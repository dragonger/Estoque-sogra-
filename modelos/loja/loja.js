/* Loja que a cliente abre pelo link. */
(() => {
const D = window.D, L = window.L, { I, campo, desenho, desenhoKit, contorno, cenaPresente } = window.Desenhos;
const esc = D.esc, R = D.reais, V = L.VENDEDORA, NOME = `Loja da ${V}`;
const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const f = { q: '', tipo: 'Tudo', marca: '', preco: '', aberto: false }, fc = { q: '', tipo: 'Tudo' };
let erros = {}, enviados = [];

/* ---------- sacola ---------- */
const linha = (t, id) => L.C.sacola.find((l) => l.t === t && l.id === id);
const prontas = () => L.C.sacola.filter((l) => l.t !== 'e'), encomendas = () => L.C.sacola.filter((l) => l.t === 'e');
const conta = () => { const ls = prontas(), da = L.alocar(ls); return { ls: ls.map((l, i) => ({ ...l, da: da[i] })), falta: ls.some((l, i) => da[i] < l.qtd), total: ls.reduce((s, l, i) => s + L.precoDe(l.t, l.id) * da[i], 0) }; };
const cabeMais = (t, id) => { if (t === 'e') return true; const ls = prontas().map((l) => ({ ...l })), l = ls.find((x) => x.t === t && x.id === id); if (l) l.qtd++; else ls.push({ t, id, qtd: 1 }); const i = l ? ls.indexOf(l) : ls.length - 1; return L.alocar(ls)[i] === ls[i].qtd; };
const mudar = (ref, n) => {
  const [t, id] = ref.split(':'), l = linha(t, id), nome = L.achar(t, id).nome;
  if (n > 0 && !cabeMais(t, id)) return L.dizer(l || L.disponivel(t, id) ? `É tudo o que a ${V} tem agora.` : 'Esta peça acabou.');
  if (!l) { L.C.sacola.push({ t, id, qtd: 1, detalhe: '' }); L.dizer(`${nome}: na sacola.`); }
  else if ((l.qtd += n) <= 0) { L.C.sacola = L.C.sacola.filter((x) => x !== l); L.dizer(`${nome}: tirado da sacola.`); }
  L.salvar(); L.pintar();
};

/* ---------- pedacos ---------- */
const temTxt = (n) => n === 1 ? '<span class="tem pouco">Última peça</span>' : n <= 3 ? `<span class="tem pouco">Só ${n}</span>` : '<span class="tem">Tem agora</span>';
const topo = (r, t) => `<div class="topo">${L.volta(r, t)}</div>`;
const barra = () => {
  const n = L.C.sacola.reduce((s, l) => s + l.qtd, 0); if (!n) return '';
  const c = conta(), e = encomendas().length;
  return `<a class="sacola-bar" href="#sacola"><span class="q"><small>${n} ${n === 1 ? 'item' : 'itens'} na sacola</small>${c.ls.length ? `<strong>${R(c.total)}</strong>` : ''}${e ? `<small>${c.ls.length ? '+ encomenda' : 'Encomenda, preço a confirmar'}</small>` : ''}</span><span class="ver">${I.sacola}Ver sacola</span></a>`;
};
const tile = ({ t, x }) => {
  const ref = `${t}:${x.id}`, l = linha(t, x.id), n = L.disponivel(t, x.id), mais = l && !cabeMais(t, x.id);
  if (t === 'k') return `<li class="item largo${l ? ' dentro' : ''}"><a href="#item/${ref}"><span class="campo">${desenhoKit(x)}</span><span class="txtk"><span class="nome">${esc(x.nome)}</span><span class="contem">${esc(L.conteudo(x))}</span><span class="preco">${R(D.precoKit(x))}</span>${n <= 3 ? `<span class="tem">${n === 1 ? 'Último kit' : `Só ${n}`}</span>` : ''}</span></a><div class="pk">${l ? L.passo(l.qtd, x.nome, ref, mais) : `<button class="bt" data-a="por" data-ref="${ref}">${I.sacola}Pôr na sacola</button>`}</div></li>`;
  return `<li class="item${l ? ' dentro' : ''}"><a href="#item/${ref}"><span class="campo" style="--c:${campo(x.tipo)}">${desenho(x)}</span><span class="nome">${esc(x.nome)}</span><span class="preco">${R(x.preco)}</span>${temTxt(n)}</a><div class="sobre">${l ? L.passo(l.qtd, x.nome, ref, mais) : `<button class="por" data-a="por" data-ref="${ref}" aria-label="Pôr na sacola: ${esc(x.nome)}">${I.mais}</button>`}</div></li>`;
};
const tileE = (x) => {
  const ref = 'e:' + x.id, l = linha('e', x.id);
  return `<li class="item${l ? ' dentro' : ''}"><a href="#item/${ref}"><span class="sel">Exemplo</span><span class="campo traco">${contorno(x.tipo.toLowerCase())}</span><span class="nome">${esc(x.nome)}</span><span class="tem azulado">Preço a confirmar</span></a><div class="sobre">${l ? L.passo(l.qtd, x.nome, ref) : `<button class="por azul" data-a="por" data-ref="${ref}" aria-label="Pôr na sacola para encomendar: ${esc(x.nome)}">${I.mais}</button>`}</div></li>`;
};
const chips = (lista, on, grupo) => `<div class="tipos" role="group" aria-label="Tipo de produto">${lista.map((t) => `<button class="tipo${t === on ? ' on' : ''}" aria-pressed="${t === on}" data-a="${grupo}" data-ref="${esc(t)}" style="--c:${campo(t)}">${t === 'Tudo' || grupo === 'tipoc' ? '' : '<i></i>'}${esc(t)}</button>`).join('')}</div>`;
const nadaAchado = `<div class="vazio"><h2>Nada por aqui</h2><p>Tente outra palavra ou limpe os filtros.</p><button class="bt" data-a="limpar">Limpar busca e filtros</button></div>`;
const busca = (id, v, ph) => `<div class="busca">${I.lupa}<input id="${id}" type="search" value="${esc(v)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off" enterkeyhint="search"></div>`;

/* ---------- listas filtradas ---------- */
const FAIXAS = { a: [0, 5000], b: [5000, 10000], c: [10000, 1e9] };
function acharProntas() {
  const q = sem(f.q).split(/\s+/).filter(Boolean);
  return L.prontaEntrega().filter(({ t, x }) => {
    if (f.tipo !== 'Tudo' && (t === 'k' ? 'Kits' : x.tipo) !== f.tipo) return false;
    const ms = t === 'k' ? x.itens.map((i) => D.produto(i.id).marca) : [x.marca], v = L.precoDe(t, x.id), alvo = sem([x.nome, x.tipo || 'kit', ...ms, t === 'k' ? L.conteudo(x) : ''].join(' '));
    return (!f.marca || ms.includes(f.marca)) && (!f.preco || (v >= FAIXAS[f.preco][0] && v < FAIXAS[f.preco][1])) && q.every((w) => alvo.includes(w));
  });
}
const resPronta = () => { const r = acharProntas(); if (r.length > 7 && r[1].t === 'k') r.splice(6, 0, ...r.splice(1, 1)); return r.length ? `<ul class="grade">${r.map(tile).join('')}</ul>` : nadaAchado; };
let marcaAtual = '';
const resCat = () => { const q = sem(fc.q).split(/\s+/).filter(Boolean), r = L.catalogo.filter((x) => x.marca === marcaAtual && (fc.tipo === 'Tudo' || x.tipo === fc.tipo) && q.every((w) => sem(x.nome + ' ' + x.tipo + ' ' + x.codigo).includes(w))); return r.length ? `<ul class="grade">${r.map(tileE).join('')}</ul>` : nadaAchado; };

/* ---------- pedido: o que a cliente le em cada situacao ---------- */
function situacao(p) {
  const enc = p.tipo === 'encomenda', busca = p.entrega === 'receber' ? 'a entrega' : 'a retirada';
  return {
    novo: enc ? ['Esperando preço e prazo', `A ${V} vai ver com a marca e responder. Nada foi pago.`, 'var(--aviso)'] : [`Esperando a ${V}`, 'Ela ainda vai confirmar se separa as peças. Nada foi pago.', 'var(--aviso)'],
    respondido: [`A ${V} respondeu`, 'Veja o preço e o prazo. Ela só encomenda se você quiser.', 'var(--ceu)'],
    combinado: ['Encomenda combinada', `${p.prazo ? 'Prazo: ' + p.prazo.toLowerCase() + '. ' : ''}A ${V} avisa quando chegar.`, 'var(--agua)'],
    reservado: L.parcial(p) ? ['Parte foi reservada', `Uma parte não deu. O resto está guardado para você. Combine ${busca} com a ${V}.`, 'var(--agua)'] : ['Reservado para você', `Está guardado com a ${V}. Combine ${busca} com ela.`, 'var(--agua)'],
    entregue: ['Entregue', `Tudo certo. A ${V} agradece!`, 'var(--pistache)'],
    recusado: ['Não deu desta vez', `A ${V} explicou: “${p.motivo}”`, 'var(--cerejaClaro)'],
    cancelado: [enc ? 'Encomenda cancelada' : 'Reserva cancelada', p.motivo ? `A ${V} explicou: “${p.motivo}”` : `Fale com a ${V} se quiser entender melhor.`, 'var(--cerejaClaro)'],
    desistiu: ['Você desistiu', 'Este pedido não vale mais. Nada foi pago.', 'var(--cinza)'],
  }[p.status];
}
function passos(p) {
  const enc = p.tipo === 'encomenda', ns = enc ? ['Pedido enviado', `${V} informa preço e prazo`, 'Você confirma', 'Entrega'] : ['Pedido enviado', `${V} confirma`, 'Reservado para você', 'Entrega'];
  const feito = { novo: 1, respondido: 2, combinado: 3, reservado: 3, entregue: 4 }[p.status];
  if (!feito) return '';
  return `<h2>Andamento</h2><ol class="passos">${ns.map((n, i) => { const c = i < feito ? 'foi' : i === feito ? 'agora' : ''; return `<li class="${c}"${c === 'agora' ? ' aria-current="step"' : ''}><span class="bola">${c === 'foi' ? I.certo : ''}</span><div><b>${n}</b>${c === 'agora' ? '<small>Esperando</small>' : ''}</div></li>`; }).join('')}</ol>`;
}
const falar = (p) => `<a class="bt cheio" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Oi, ${V}! É sobre o meu pedido ${p.id}.`)}">${I.zap}Falar com a ${V}</a>`;
const cartao = (p) => `<li><a class="cart" href="#pedido/${p.id}"><span class="l1"><b>${situacao(p)[0]}</b>${I.seta}</span><small>Pedido ${p.id} · ${L.quando(p.criado)}</small><span class="minis">${L.aceitas(p).slice(0, 3).map(L.mini).join('')}${L.total(p) ? `<span class="preco">${R(L.total(p))}</span>` : ''}</span></a></li>`;
const meus = () => L.C.meus.map(L.pedido).filter(Boolean);

const FECHADA = () => ({ titulo: NOME + ' · fechada', h: `<div class="fechada">${L.toldo('tf')}<div class="fachada"><h1>${NOME}</h1><div class="situ" style="--c:var(--cinza);margin-top:18px"><h2 style="margin:0;font-size:1.75rem">Fechada no momento</h2><p>A ${V} não está recebendo pedidos agora. Volte a abrir este link mais tarde.</p>${meus().length ? `<p><b>Pedidos que você já fez continuam valendo.</b></p>` : ''}</div><div class="pilha" style="margin-top:14px">${meus().length ? `<a class="bt cheio" href="#pedidos">${I.recibo}Ver meus pedidos</a>` : ''}<a class="bt cheio" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Oi, ${V}! Quando a loja abre?`)}">${I.zap}Falar com a ${V}</a></div>${rodape}</div></div>` });
const rodape = `<div class="rodape"><a href="#testar">Testar situações (só na maquete)</a></div>`;
const NAO = () => ({ titulo: 'Não encontrado · ' + NOME, h: `<div class="pg">${topo('inicio', 'Início')}<div class="vazio"><h1>Não encontramos isto</h1><p>O link pode estar incompleto.</p><a class="bt pri" href="#inicio">Ir para a loja</a></div></div>` });
const aberta = (fn) => (a) => L.S.aberta ? fn(a) : FECHADA();

const rotas = {
  inicio: aberta(() => {
    const n = L.prontaEntrega().length, ms = L.marcasNaLoja(), ativo = meus().find((p) => !['entregue', 'recusado', 'cancelado', 'desistiu'].includes(p.status));
    return { titulo: NOME, pe: barra(), h: `${L.toldo('ta')}<div class="fachada"><h1>${NOME}</h1><p>Escolha aqui. A ${V} confirma e combina com você.</p>
      ${ativo ? `<a class="meu" href="#pedido/${ativo.id}">${I.relogio}<span>${situacao(ativo)[0]}</span><b>Ver</b></a>` : ''}
      ${n ? `<a class="porta tem-agora" href="#pronta"><span class="prat" aria-hidden="true">${desenho(D.produto('p1'))}${desenho(D.produto('p2'))}${desenho(D.produto('p4'))}</span><span class="cab"><span><span class="nomep">Pronta entrega</span><span class="sub">Está com a ${V} agora</span></span><span class="ir">${I.volta}</span></span></a>`
        : `<div class="porta" style="background:var(--cinza);padding:18px"><span class="nomep">Pronta entrega</span><span class="sub">Hoje não tem peça pronta.</span></div>`}
      ${ms.length ? `<a class="porta sob" href="#catalogo"><span class="prat" aria-hidden="true">${contorno('anel')}${contorno('colar')}${contorno('brinco')}</span><span class="cab"><span><span class="nomep">Catálogo das marcas</span><span class="sub">Vem por encomenda</span></span><span class="ir">${I.volta}</span></span></a>` : ''}
      <div class="bilhete"><div><b>Você não paga nada aqui.</b> O pagamento é direto com a ${V}, na entrega.</div></div>
      <div class="rodape">${meus().length ? '<a href="#pedidos">Meus pedidos</a>' : ''}<a href="#testar">Testar situações (só na maquete)</a></div></div>` };
  }),
  pronta: aberta(() => {
    const tudo = L.prontaEntrega();
    if (!tudo.length) return { titulo: 'Pronta entrega · ' + NOME, pe: barra(), h: `<div class="pg">${topo('inicio', 'Início')}<h1>Pronta entrega</h1><div class="vazio">${contorno('colar')}<h2>Hoje não tem peça pronta</h2><p>Você pode encomendar pelo catálogo das marcas.</p>${L.marcasNaLoja().length ? '<a class="bt pri azul" href="#catalogo">Ver catálogo das marcas</a>' : ''}</div></div>` };
    const tipos = ['Tudo', ...new Set(tudo.map(({ t, x }) => t === 'k' ? 'Kits' : x.tipo))], ms = [...new Set(tudo.filter((i) => i.t === 'p').map((i) => i.x.marca))];
    if (!tipos.includes(f.tipo)) f.tipo = 'Tudo'; if (!ms.includes(f.marca)) f.marca = '';
    const nf = !!f.marca + !!f.preco;
    return { titulo: 'Pronta entrega · ' + NOME, pe: barra(), h: `<div class="pg">${topo('inicio', 'Início')}<h1>Pronta entrega</h1><p><small>Está com a ${V} agora.</small></p>
      <div class="busca-linha">${busca('q', f.q, 'Buscar')}<button class="ferr" data-a="filtro" data-ref="" aria-expanded="${f.aberto}" aria-controls="filtros">${I.filtro}Filtrar${nf ? ` (${nf})` : ''}</button></div>
      <div class="filtros" id="filtros"${f.aberto ? '' : ' hidden'}><div><label for="fm">Marca</label><select class="cx" id="fm"><option value="">Todas</option>${ms.map((m) => `<option${m === f.marca ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></div><div><label for="fp">Preço</label><select class="cx" id="fp">${[['', 'Todos'], ['a', 'Até R$ 50'], ['b', 'R$ 50 a 100'], ['c', 'Mais de R$ 100']].map(([v, n]) => `<option value="${v}"${v === f.preco ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>
      ${chips(tipos, f.tipo, 'tipo')}<div id="res">${resPronta()}</div></div>` };
  }),
  catalogo: aberta((m) => {
    const ms = L.marcasNaLoja();
    if (m && !ms.includes(m)) return NAO();
    if (!m) return { titulo: 'Catálogo das marcas · ' + NOME, pe: barra(), h: `<div class="pg azuis">${topo('inicio', 'Início')}<h1>Catálogo das marcas</h1><p>Peças que a ${V} encomenda para você.</p>
      <div class="bilhete azul">${I.relogio}<div><b>Preço e prazo a confirmar.</b> A ${V} responde, e você decide se quer.</div></div>
      <h2>Escolha a marca</h2>${ms.length ? `<ul class="marcas" style="margin:0">${ms.map((x) => `<li><a href="#catalogo/${encodeURIComponent(x)}"><span><b>${esc(x)}</b><small>${L.catalogo.filter((c) => c.marca === x).length} itens de exemplo</small></span>${I.volta}</a></li>`).join('')}</ul>` : '<p class="nada">Nenhuma marca no momento.</p>'}</div>` };
    if (m !== marcaAtual) { marcaAtual = m; fc.q = ''; fc.tipo = 'Tudo'; }
    const tipos = ['Tudo', ...new Set(L.catalogo.filter((x) => x.marca === m).map((x) => x.tipo))];
    return { titulo: `${m} · Catálogo · ${NOME}`, pe: barra(), h: `<div class="pg azuis">${topo('catalogo', 'Marcas')}<h1>${esc(m)}</h1><p class="azulado">Por encomenda. Preço e prazo a confirmar.</p><p class="dica">Itens inventados para a maquete. Não são produtos da marca.</p>
      <div class="busca-linha">${busca('qc', fc.q, 'Buscar nome ou código')}</div>${chips(tipos, fc.tipo, 'tipoc')}<div id="res">${resCat()}</div></div>` };
  }),
  item: aberta((ref) => {
    const [t, id] = (ref || '').split(':'), x = L.achar(t, id); if (!x) return NAO();
    const l = linha(t, id);
    if (t === 'e') return { titulo: `${x.nome} · ${NOME}`, pe: `<div class="linhape azuis">${l ? L.passo(l.qtd, x.nome, ref) : ''}${l ? '<a class="bt pri azul" href="#sacola">Ver sacola</a>' : `<button class="bt pri azul" data-a="por" data-ref="${ref}">Quero encomendar</button>`}</div>`,
      h: `<div class="pg"><div class="ficha traco"><div class="topo">${L.volta('catalogo/' + encodeURIComponent(x.marca), x.marca)}</div><div class="des">${contorno(x.tipo.toLowerCase())}</div></div><h1>${esc(x.nome)}</h1><p><small>${esc(x.marca)} · código ${x.codigo} · item de exemplo</small></p><p class="precao azulado" style="font-size:1.75rem">Preço a confirmar</p><p style="margin-top:8px">${esc(x.texto)}</p>
      <div class="cp"><label for="det">Tamanho, cor ou detalhe (se quiser)</label><input class="cx" id="det" maxlength="80" data-ref="${id}" value="${esc(l ? l.detalhe : rascunho[id] || '')}"></div>
      <div class="bilhete azul">${I.relogio}<div>Vem por encomenda. A ${V} informa o preço e o prazo, e só pede se você quiser.</div></div></div>` };
    const n = L.aparece(id) ? L.disponivel(t, id) : 0, k = t === 'k';
    return { titulo: `${x.nome} · ${NOME}`, pe: !n ? '<a class="bt pri cheio" href="#pronta">Ver outras peças</a>' : `<div class="linhape">${l ? L.passo(l.qtd, x.nome, ref, !cabeMais(t, id)) : ''}${l ? '<a class="bt pri" href="#sacola">Ver sacola</a>' : `<button class="bt pri" data-a="por" data-ref="${ref}">${I.sacola}Pôr na sacola</button>`}</div>`,
      h: `<div class="pg"><div class="ficha" style="--c:${k ? 'var(--pistache)' : campo(x.tipo)}"><div class="topo">${L.volta('pronta', 'Pronta entrega')}</div><div class="des">${k ? desenhoKit(x) : desenho(x)}</div></div><h1>${esc(x.nome)}</h1>${k ? '' : `<p><small>${esc(x.marca)} · ${esc(x.tipo)}</small></p>`}
      <p class="precao">${R(L.precoDe(t, id))}</p><p>${!n ? '<b class="pouco">Acabou</b>' : n === 1 ? `<b class="pouco">${k ? 'Último kit' : 'Última peça'}</b>` : n <= 3 ? `<b class="pouco">Só ${n}</b>` : 'Tem agora'}</p>
      ${k ? `<h2>O que vem no kit</h2><ul>${x.itens.map((i) => { const p = D.produto(i.id); return `<li class="it" style="align-items:center">${L.mini({ t: 'p', id: i.id })}<div class="info"><b class="t">${i.qtd > 1 ? i.qtd + ' ' : ''}${esc(p.nome)}</b><small>${esc(p.marca)}</small></div></li>`; }).join('')}</ul>` : ''}
      ${n ? `<div class="bilhete"><div>Está com a ${V}. Você retira ou ela entrega, como combinarem.</div></div>` : `<div class="bilhete ruim">${I.alerta}<div>Esta peça não está mais disponível. Quem sabe outra?</div></div>`}</div>` };
  }),
  sacola: aberta(() => {
    const c = conta(), es = encomendas();
    if (!L.C.sacola.length) return { titulo: 'Sacola · ' + NOME, h: `<div class="pg">${topo('inicio', 'Início')}<h1>Sua sacola</h1><div class="vazio"><p>Ainda não tem nada aqui.</p><a class="bt pri" href="#pronta">Ver pronta entrega</a></div></div>` };
    const nada = c.ls.length && c.ls.every((l) => !l.da) && !es.length;
    return { titulo: 'Sacola · ' + NOME, pe: `${c.ls.length ? `<div class="total"><span>${es.length ? 'Total da pronta entrega' : 'Total'}</span><strong>${R(c.total)}</strong></div>` : ''}${c.falta ? '<button class="bt pri cheio" data-a="tirarFalta">Tirar o que acabou</button>' : `<a class="bt pri cheio" href="#dados">Continuar</a>`}`,
      h: `<div class="pg">${topo(c.ls.length || !es.length ? 'pronta' : 'catalogo', 'Escolher mais')}<h1>Sua sacola</h1>
      ${c.falta ? `<div class="bilhete ruim" role="alert">${I.alerta}<div><b>Acabou enquanto você escolhia.</b> Outra pessoa ficou com ${nada ? 'o que você queria' : 'parte do que você queria'}.</div></div>` : ''}
      ${c.ls.length ? `<section class="grupo"><h2><i></i>Pronta entrega</h2><ul>${c.ls.map((l) => { const x = L.achar(l.t, l.id), ref = `${l.t}:${l.id}`; return `<li class="it">${L.mini(l)}<div class="info"><b class="t">${esc(x.nome)}</b>${l.t === 'k' ? `<small>${esc(L.conteudo(x))}</small>` : ''}${l.da < l.qtd ? `<span class="fica">${l.da ? `Agora só tem ${l.da}` : 'Acabou'}</span>` : ''}<div class="linha2">${l.da ? L.passo(l.qtd, x.nome, ref, !cabeMais(l.t, l.id)) : `<button class="bt" data-a="tirar" data-ref="${ref}" aria-label="Tirar ${esc(x.nome)}">Tirar</button>`}<span class="preco">${l.da ? R(L.precoDe(l.t, l.id) * l.da) : ''}</span></div></div></li>`; }).join('')}</ul></section>` : ''}
      ${es.length ? `<section class="grupo enc"><h2><i></i>Encomenda</h2><p class="dica">Vai como um pedido à parte. A ${V} informa preço e prazo.</p><ul>${es.map((l) => { const x = L.achar('e', l.id); return `<li class="it">${L.mini(l)}<div class="info"><b class="t">${esc(x.nome)}</b><small>${esc(x.marca)}${l.detalhe ? ' · ' + esc(l.detalhe) : ''}</small><div class="linha2">${L.passo(l.qtd, x.nome, 'e:' + l.id)}</div></div></li>`; }).join('')}</ul></section>` : ''}</div>` };
  }),
  dados: aberta(() => {
    if (!L.C.sacola.length || conta().falta) return rotas.sacola();
    const d = L.C.dados, e = (k) => erros[k] ? `<p class="erro" id="e-${k}">${erros[k]}</p>` : '', inv = (k) => erros[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : '';
    return { titulo: 'Seus dados · ' + NOME, pe: `<button class="bt pri cheio" data-a="enviar">Enviar pedido para a ${V}</button>`, h: `<div class="pg">${topo('sacola', 'Sacola')}<h1>Para quem é o pedido?</h1>
      <div class="cp"><label for="nome">Seu nome</label><input class="cx" id="nome" data-d="nome" autocomplete="name" maxlength="60" value="${esc(d.nome)}"${inv('nome')}>${e('nome')}</div>
      <div class="cp"><label for="zap">Seu WhatsApp, com DDD</label><input class="cx" id="zap" data-d="zap" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(11) 90000-0000" value="${esc(L.fone(d.zap))}"${inv('zap')}>${e('zap')}</div>
      <fieldset class="cp"${inv('entrega')}><legend>Como você quer receber?</legend><div class="opcoes"><label class="op"><input type="radio" name="ent" value="retirar"${d.entrega === 'retirar' ? ' checked' : ''}><span>Vou retirar<small>O lugar e a hora a ${V} combina com você</small></span></label><label class="op"><input type="radio" name="ent" value="receber"${d.entrega === 'receber' ? ' checked' : ''}><span>Quero receber<small>O endereço vocês combinam pelo WhatsApp</small></span></label></div>${e('entrega')}</fieldset>
      <div class="cp"><label for="obs">Quer dizer alguma coisa? (se quiser)</label><textarea class="cx" id="obs" data-d="obs" maxlength="300" placeholder="Ex.: é para presente">${esc(d.obs)}</textarea></div>
      <p class="dica" style="margin-top:14px"><b>Privacidade:</b> seu nome e WhatsApp vão só para a ${V}, para cuidar deste pedido.</p>
      <div class="bilhete"><div><b>Você não paga nada agora.</b> A ${V} ainda vai confirmar o pedido.</div></div></div>` };
  }),
  enviado: () => {
    const ps = enviados.map(L.pedido).filter(Boolean); if (!ps.length) return rotas.pedidos();
    const dois = ps.length > 1;
    return { titulo: 'Pedido enviado · ' + NOME, h: `<div class="feito" style="--c:var(--gema)"><div class="cena">${cenaPresente()}</div><div class="papel"><h1>${dois ? 'Pedidos enviados' : 'Pedido enviado'}</h1><p style="margin-top:8px"><b>Falta a ${V} confirmar.</b> ${ps.some((p) => p.tipo === 'pronta') ? 'As peças ainda não estão reservadas.' : 'Ela vai informar o preço e o prazo.'}</p><p><b>Nada foi pago.</b></p>
      ${dois ? '<p>A encomenda foi em um pedido à parte, porque demora mais.</p>' : ''}
      <div class="pilha" style="margin-top:18px">${ps.map((p, i) => `<a class="bt cheio${i ? '' : ' pri'}" href="#pedido/${p.id}">${dois ? (p.tipo === 'pronta' ? 'Acompanhar pronta entrega' : 'Acompanhar encomenda') : 'Acompanhar pedido'}</a>`).join('')}<a class="bt cheio" href="#inicio">Voltar para a loja</a></div></div></div>` };
  },
  pedidos: () => { const ps = meus(); return { titulo: 'Meus pedidos · ' + NOME, h: `<div class="pg">${topo('inicio', 'Início')}<h1>Meus pedidos</h1>${ps.length ? `<ul>${ps.map(cartao).join('')}</ul>` : '<p class="nada">Você ainda não fez pedido neste celular.</p>'}</div>` }; },
  pedido: (id) => {
    const p = L.pedido(id); if (!p) return NAO();
    const [t, s, cor] = situacao(p), enc = p.tipo === 'encomenda', usaOk = !['novo', 'recusado', 'desistiu'].includes(p.status), foi = L.aceitas(p), nao = usaOk ? p.linhas.filter((l) => (l.ok ?? 0) < l.qtd) : [];
    const li = (l, q) => `<li class="it" style="align-items:center">${L.mini(l)}<div class="info"><b class="t">${q > 1 ? q + ' ' : ''}${esc(l.nome)}</b>${l.detalhe ? `<small>${esc(l.detalhe)}</small>` : ''}</div>${l.valor ? `<span class="dir">${R(l.valor * q)}</span>` : ''}</li>`;
    const tot = L.total(p);
    return { titulo: `Pedido ${p.id} · ${t}`, pe: p.status === 'respondido' ? `<div class="total"><span>Total</span><strong>${R(tot)}</strong></div><button class="bt pri azul cheio" data-a="aceitar" data-ref="${p.id}">Quero, pode encomendar</button><button class="bt cheio" style="margin-top:8px" data-a="desistir" data-ref="${p.id}">Não quero</button>` : '',
      h: `<div class="pg">${topo(L.C.meus.includes(p.id) ? 'pedidos' : 'inicio', L.C.meus.includes(p.id) ? 'Meus pedidos' : 'Início')}<div class="situ" style="--c:${cor}"><span class="rot">Pedido ${p.id}${enc ? ' · encomenda' : ''}</span><h1>${t}</h1><p>${esc(s)}</p></div>
      ${p.status === 'respondido' && p.prazo ? `<p class="precao" style="font-size:1.5rem;margin-top:18px">${esc(p.prazo)}</p><p><small>Prazo para chegar, segundo a ${V}</small></p>` : ''}
      <h2>${usaOk && nao.length ? (enc ? 'Dá para encomendar' : p.status === 'reservado' ? 'Guardado para você' : 'Itens') : 'Itens'}</h2><ul>${foi.map((l) => li(l, l.ok ?? l.qtd)).join('')}</ul>
      ${tot && p.status !== 'respondido' ? `<div class="total" style="margin-top:10px"><span>Total</span><strong>${R(tot)}</strong></div>` : ''}${p.status === 'reservado' || p.status === 'combinado' ? `<p class="dica">Você paga direto para a ${V}, na entrega.</p>` : ''}
      ${nao.length ? `<h2>Não deu</h2><ul>${nao.map((l) => li({ ...l, valor: null }, l.qtd - (l.ok || 0))).join('')}</ul>` : ''}
      ${passos(p)}<div class="pilha" style="margin-top:24px">${falar(p)}${p.status === 'novo' ? `<button class="bt txt cheio" data-a="desistir" data-ref="${p.id}">Desistir do pedido</button>` : ''}${['recusado', 'cancelado', 'entregue', 'desistiu'].includes(p.status) && L.S.aberta ? '<a class="bt cheio" href="#pronta">Ver outras peças</a>' : ''}</div></div>` };
  },
  testar: () => ({ titulo: 'Testar situações', h: `<div class="pg">${topo('inicio', 'Início')}<h1>Testar situações</h1><p>Esta página só existe na maquete. Ajuda a ver o que é difícil de acontecer na hora.</p>
    <h2>Loja</h2><div class="pilha"><button class="bt cheio" data-a="t" data-ref="aberta">Loja aberta, com produtos</button><button class="bt cheio" data-a="t" data-ref="fechada">Loja fechada</button><button class="bt cheio" data-a="t" data-ref="vazia">Loja sem pronta entrega</button><button class="bt cheio" data-a="t" data-ref="acabou">Peça que acabou na sacola</button></div>
    <h2>Pedido em cada situação</h2><div class="pilha">${[['1042', 'Aguardando'], ['1040', 'Reservado'], ['1041', 'Parte aprovada'], ['1039', 'Recusado'], ['1038', 'Entregue'], ['1045', 'Encomenda com preço']].map(([i, n]) => `<a class="bt cheio" href="#pedido/${i}">${n}</a>`).join('')}</div>
    <h2>Outros</h2><div class="pilha"><a class="bt cheio" href="pedidos.html">${I.recibo}Abrir o app da ${V}</a><button class="bt cheio" data-a="t" data-ref="zerar">Recomeçar a maquete</button></div></div>` }),
};
const rascunho = {};

/* ---------- acoes ---------- */
function enviar() {
  const d = L.C.dados, n = L.numeros(d.zap); erros = {};
  if (!(d.nome || '').trim()) erros.nome = 'Escreva seu nome.';
  if (n.length < 10 || n.length > 11) erros.zap = 'Confira o número. Precisa do DDD e do telefone.';
  if (!d.entrega) erros.entrega = 'Escolha uma das duas opções.';
  if (Object.keys(erros).length) { L.pintar(); document.querySelector('input[aria-invalid=true], [aria-invalid=true] input').focus(); return; }
  if (!L.S.aberta) return L.ir('inicio');
  if (conta().falta) return L.ir('sacola');
  enviados = [];
  for (const [tipo, ls] of [['pronta', prontas()], ['encomenda', encomendas()]]) {
    if (!ls.length) continue;
    const id = String(L.S.prox++);
    L.S.pedidos.unshift({ id, tipo, status: 'novo', criado: Date.now(), cliente: { nome: d.nome.trim(), zap: n }, entrega: d.entrega, obs: (d.obs || '').trim(), motivo: '', prazo: '', linhas: ls.map((l) => ({ t: l.t, id: l.id, qtd: l.qtd, detalhe: l.detalhe || '', nome: L.achar(l.t, l.id).nome, valor: l.t === 'e' ? null : L.precoDe(l.t, l.id) })) });
    L.C.meus.unshift(id); enviados.push(id);
  }
  L.C.sacola = []; d.obs = ''; L.salvar(); L.ir('enviado');
}
const testes = {
  aberta: () => { L.S.aberta = true; L.S.ocultos = []; L.S.marcasOff = []; L.S.estoque.p5 = Math.max(1, L.S.estoque.p5); L.salvar(); L.ir('inicio'); },
  fechada: () => { L.S.aberta = false; L.salvar(); L.ir('inicio'); },
  vazia: () => { L.S.aberta = true; L.S.ocultos = [...D.produtos, ...D.kits].map((x) => x.id); L.salvar(); L.ir('inicio'); },
  acabou: () => { testes.aberta(); L.C.sacola = [{ t: 'p', id: 'p5', qtd: 1 }, { t: 'p', id: 'p3', qtd: 1 }]; L.S.estoque.p5 = 0; L.salvar(); L.ir('sacola'); },
  zerar: () => { L.recomecar(); L.ir('inicio'); L.dizer('A maquete voltou ao começo.'); },
};
const acoes = {
  por: (ref) => { mudar(ref, 1); const [t, id] = ref.split(':'), l = linha(t, id); if (l && t === 'e' && rascunho[id]) { l.detalhe = rascunho[id]; L.salvar(); } },
  mais: (ref) => mudar(ref, 1), menos: (ref) => mudar(ref, -1),
  tirar: (ref) => { const [t, id] = ref.split(':'); L.C.sacola = L.C.sacola.filter((l) => !(l.t === t && l.id === id)); L.salvar(); L.pintar(); },
  tirarFalta: () => { const c = conta(); L.C.sacola = [...c.ls.filter((l) => l.da).map(({ da, ...l }) => ({ ...l, qtd: da })), ...encomendas()]; L.salvar(); L.ir('sacola'); L.dizer('Sacola atualizada.'); },
  tipo: (t) => { f.tipo = t; L.pintar(); }, tipoc: (t) => { fc.tipo = t; L.pintar(); },
  filtro: () => { f.aberto = !f.aberto; L.pintar(); },
  limpar: () => { Object.assign(f, { q: '', tipo: 'Tudo', marca: '', preco: '' }); Object.assign(fc, { q: '', tipo: 'Tudo' }); L.pintar(); },
  enviar,
  aceitar: (id) => { const p = L.pedido(id); if (p.status !== 'respondido') return L.pintar(); p.status = 'combinado'; L.salvar(); L.pintar(); L.dizer(`A ${V} vai encomendar para você.`); },
  desistir: (id) => L.abrir(`<h2>Desistir deste pedido?</h2><p>A ${V} vai ser avisada. Nada foi pago.</p><button class="bt pri cheio" data-a="desistirSim" data-ref="${esc(id)}">Sim, desistir</button><button class="bt cheio" data-a="fechar">Não, manter o pedido</button>`),
  desistirSim: (id) => { const p = L.pedido(id); L.fechar(); if (['novo', 'respondido'].includes(p.status)) { p.status = 'desistiu'; L.salvar(); } L.pintar(); },
  fechar: () => L.fechar(),
  t: (k) => testes[k](),
};
document.addEventListener('input', (e) => {
  const x = e.target, res = document.querySelector('#res');
  if (x.id === 'q') { f.q = x.value; res.innerHTML = resPronta(); }
  else if (x.id === 'qc') { fc.q = x.value; res.innerHTML = resCat(); }
  else if (x.id === 'det') { const l = linha('e', x.dataset.ref); rascunho[x.dataset.ref] = x.value; if (l) { l.detalhe = x.value; L.salvar(); } }
  else if (x.dataset.d === 'zap') { const fim = x.selectionStart === x.value.length; if (fim && !/delete/.test(e.inputType || '')) x.value = L.fone(x.value); L.C.dados.zap = L.numeros(x.value); L.salvar(); }
  else if (x.dataset.d) { L.C.dados[x.dataset.d] = x.value; L.salvar(); }
  else if (x.name === 'ent') { L.C.dados.entrega = x.value; L.salvar(); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'fm') { f.marca = e.target.value; L.pintar(); document.querySelector('#fm').focus(); } if (e.target.id === 'fp') { f.preco = e.target.value; L.pintar(); document.querySelector('#fp').focus(); } });
L.app({ rotas, acoes });
})();
