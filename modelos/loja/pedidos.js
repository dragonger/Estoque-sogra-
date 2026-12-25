/* Pedidos e "Minha loja" no aplicativo da vendedora. */
(() => {
const D = window.D, L = window.L, { I, cenaPresente } = window.Desenhos;
const esc = D.esc, R = D.reais;
let aba = 'novos', escolha = null, feitoId = null, resposta = null;

const ps = (tipo, ...st) => L.S.pedidos.filter((p) => p.tipo === tipo && st.includes(p.status));
const nNovos = () => ps('pronta', 'novo').length + ps('encomenda', 'novo').length;
const topo = (r = 'inicio', t = 'Pedidos') => `<div class="topo">${L.volta(r, t)}</div>`;
const NAO = () => ({ titulo: 'Pedido não encontrado', h: `<div class="pg">${topo()}<h1>Pedido não encontrado</h1></div>` });
const primeiro = (p) => esc(p.cliente.nome.split(/\s+/)[0]);
const zap = (p, texto, rot = 'Chamar no WhatsApp') => `<a class="bt cheio" target="_blank" rel="noopener" href="https://wa.me/55${L.numeros(p.cliente.zap)}?text=${encodeURIComponent(texto)}">${I.zap}${rot}</a>`;
const SELO = { respondido: ['Esperando a cliente responder', ''], recusado: ['Recusado', 'ruim'], cancelado: ['Cancelado', 'ruim'], desistiu: ['A cliente desistiu', ''], combinado: ['Ela aceitou', 'bom'] };
function cartao(p) {
  const curto = p.tipo === 'pronta' && p.status === 'novo' && L.alocar(p.linhas).some((n, i) => n < p.linhas[i].qtd), s = SELO[p.status], ls = L.aceitas(p), t = L.total(p);
  return `<li><a class="cart ${p.status}" href="#pedido/${p.id}"><span class="l1"><b>${esc(p.cliente.nome)}</b>${I.seta}</span><small>${L.quando(p.criado)} · ${L.pecas(ls)} · ${p.entrega === 'receber' ? 'entregar' : 'vai retirar'}</small><span class="minis">${ls.slice(0, 3).map(L.mini).join('')}${ls.length > 3 ? `<b>+${ls.length - 3}</b>` : ''}${t ? `<span class="preco">${R(t)}</span>` : ''}</span>${curto ? '<span class="selo ruim">Falta peça para este pedido</span>' : ''}${s ? `<span class="selo ${s[1]}">${s[0]}</span>` : ''}</a></li>`;
}
const grupo = (tit, l, enc) => `<section class="grupo${enc ? ' enc' : ''}"><h2><i></i>${tit}</h2><ul>${l.map(cartao).join('')}</ul></section>`;
const linhaIt = (l, q, extra = '') => `<li class="it" style="align-items:center">${L.mini(l)}<div class="info"><b class="t">${q > 1 ? q + ' ' : ''}${esc(l.nome)}</b>${l.t === 'k' ? `<small>${esc(L.conteudo(D.kit(l.id)))}</small>` : ''}${l.t === 'e' ? `<small>${esc(L.achar('e', l.id).marca)} · ${L.achar('e', l.id).codigo}</small>` : ''}${l.detalhe ? `<small><b>“${esc(l.detalhe)}”</b></small>` : ''}${extra}</div>${l.valor ? `<span class="dir">${R(l.valor * q)}</span>` : ''}</li>`;
const quem = (p) => `<h1>${esc(p.cliente.nome)}</h1><p><small>Pedido ${p.id} · ${L.quando(p.criado)}</small></p><p>${esc(L.fone(p.cliente.zap))} · <b>${p.entrega === 'receber' ? 'Quer receber' : 'Vai retirar'}</b></p>${p.obs ? `<div class="bilhete amarelo"><div>“${esc(p.obs)}”</div></div>` : ''}`;
/** Nome de outra cliente que espera a mesma peca, quando nao da para as duas. */
const disputa = (p, l, n) => { const o = ps('pronta', 'novo').find((x) => x !== p && x.linhas.some((y) => y.t === 'p' && y.id === l.id && y.qtd + l.qtd > n)); return o ? o.cliente.nome.split(/\s+/)[0] : ''; };
const MOTIVOS = ['A peça acabou.', 'Não consigo entregar neste endereço.', 'Não consegui falar com você.', 'Outro motivo'];

const rotas = {
  inicio: () => {
    const nn = nNovos();
    const pn = ps('pronta', 'novo').reverse(), en = [...ps('encomenda', 'novo').reverse(), ...ps('encomenda', 'respondido')], pr = ps('pronta', 'reservado'), er = ps('encomenda', 'combinado');
    const fim = L.S.pedidos.filter((p) => p.status === 'entregue'), nao = L.S.pedidos.filter((p) => ['recusado', 'cancelado', 'desistiu'].includes(p.status));
    const corpo = {
      novos: (pn.length ? grupo('Pronta entrega', pn) : '') + (en.length ? grupo('Encomendas', en, 1) : '') || '<p class="nada" style="margin-top:14px">Nenhum pedido novo. Mande o link da loja para as clientes.</p><a class="bt cheio" href="#loja">Pegar o link da loja</a>',
      reservados: (pr.length ? grupo('Separar e entregar', pr) : '') + (er.length ? grupo('Encomendas', er, 1) : '') || '<p class="nada" style="margin-top:14px">Nada reservado agora.</p>',
      entregues: (fim.length ? grupo('Entregues', fim) : '<p class="nada" style="margin-top:14px">Nenhuma entrega ainda.</p>') + (nao.length ? grupo('Não deram certo', nao) : ''),
    }[aba];
    return { titulo: 'Pedidos · Meu Estoque', h: `<div class="pg"><h1>Pedidos</h1><a class="lojinha${L.S.aberta ? '' : ' off'}" href="#loja">${I.loja}<span>Loja ${L.S.aberta ? 'aberta' : 'fechada'}</span>${L.S.aberta ? 'Mandar link' : 'Abrir'}${I.seta}</a>
      <div class="seg" role="group" aria-label="Situação dos pedidos">${[['novos', 'Novos', nn], ['reservados', 'Reservados', 0], ['entregues', 'Entregues', 0]].map(([k, n, q]) => `<button class="tipo${k === aba ? ' on' : ''}" aria-pressed="${k === aba}" data-a="aba" data-ref="${k}">${n}${q ? ` <span class="n">${q}</span>` : ''}</button>`).join('')}</div>${corpo}</div>` };
  },
  pedido: (id) => {
    const p = L.pedido(id); if (!p) return NAO();
    const enc = p.tipo === 'encomenda', da = L.alocar(p.linhas), livre = L.livre(), tot = L.total(p);
    const itens = (extra) => `<h2>${enc ? 'Encomenda' : 'Itens'}</h2><ul>${L.aceitas(p).map((l) => linhaIt(l, l.ok ?? l.qtd, extra ? extra(l) : '')).join('')}</ul>`;
    const nao = !['novo', 'recusado', 'desistiu'].includes(p.status) ? p.linhas.filter((l) => (l.ok ?? 0) < l.qtd) : [];
    const naoH = nao.length ? `<h2>Ficou de fora</h2><ul>${nao.map((l) => linhaIt({ ...l, valor: null }, l.qtd - (l.ok || 0))).join('')}</ul>` : '';
    const caixa = (h) => `<div class="pg${enc ? ' azuis' : ''}">${topo()}${h}</div>`, tit = `Pedido de ${p.cliente.nome}`;
    const totalPe = (t = 'Total') => `<div class="total"><span>${t}</span><strong>${R(tot)}</strong></div>`;
    if (p.status === 'novo' && !enc) {
      const falta = da.some((n, i) => n < p.linhas[i].qtd), zero = da.every((n) => !n);
      const est = (l) => { const n = da[p.linhas.indexOf(l)]; if (n < l.qtd) return `<span class="fica">${n ? `Você só tem ${n}` : 'Você não tem mais'}</span>`; const o = l.t === 'p' && disputa(p, l, livre[l.id]); return l.t === 'p' ? `<small>Você tem ${livre[l.id]}</small>${o ? `<span class="fica">${esc(o)} também quer</span>` : ''}` : '<small>Dá para montar</small>'; };
      return { titulo: tit, pe: totalPe('Total do pedido') + (zero ? `<a class="bt pri cheio" href="#recusar/${id}">Recusar e explicar</a>` : falta ? `<a class="bt pri cheio" href="#escolher/${id}">Escolher o que dá para reservar</a><a class="bt txt cheio" href="#recusar/${id}">Recusar pedido</a>` : `<button class="bt pri cheio" data-a="aprovar" data-ref="${id}">Aprovar tudo</button><div class="bts" style="margin-top:8px"><a class="bt" href="#escolher/${id}">Escolher itens</a><a class="bt txt" href="#recusar/${id}">Recusar</a></div>`),
        h: caixa(quem(p) + (falta ? `<div class="bilhete ruim">${I.alerta}<div><b>${zero ? 'Não tem mais nada deste pedido.' : 'Falta peça.'}</b> Já ficou reservada para outra cliente ou acabou.</div></div>` : '') + itens(est) + `<p class="dica">Ao aprovar, as peças ficam guardadas para ela e saem da loja.</p><div style="margin-top:16px">${zap(p, `Oi, ${p.cliente.nome.split(' ')[0]}! Recebi seu pedido ${p.id}.`)}</div>`) };
    }
    if (p.status === 'novo') return { titulo: tit, pe: `<a class="bt pri azul cheio" href="#responder/${id}">Informar preço e prazo</a><a class="bt txt cheio" href="#recusar/${id}">Não consigo encomendar</a>`, h: caixa(quem(p) + itens() + `<p class="dica">Nada é encomendado ainda. Ela vê o preço e diz se quer.</p><div style="margin-top:16px">${zap(p, `Oi, ${p.cliente.nome.split(' ')[0]}! Recebi sua encomenda ${p.id}.`)}</div>`) };
    if (p.status === 'respondido') return { titulo: tit, pe: totalPe() + `<button class="bt pri azul cheio" data-a="aceitou" data-ref="${id}">Ela aceitou pelo WhatsApp</button><button class="bt txt cheio" data-a="cancelar" data-ref="${id}">Cancelar encomenda</button>`, h: caixa(quem(p) + `<div class="bilhete azul">${I.relogio}<div><b>Esperando ela responder.</b> Prazo que você deu: ${esc(p.prazo.toLowerCase())}.</div></div>` + itens() + naoH + `<div style="margin-top:16px">${zap(p, `Oi, ${p.cliente.nome.split(' ')[0]}! Já respondi sua encomenda ${p.id}: ${R(tot)}. Quer que eu peça?`)}</div>`) };
    if (p.status === 'reservado' || p.status === 'combinado') return { titulo: tit, pe: totalPe('Vai receber') + `<button class="bt pri cheio" data-a="entregar" data-ref="${id}">Confirmar entrega</button><button class="bt txt cheio" data-a="cancelar" data-ref="${id}">Cancelar ${enc ? 'encomenda' : 'reserva'}</button>`, h: caixa(quem(p) + `<div class="bilhete ${enc ? 'azul' : ''}">${enc ? I.relogio : I.sacola}<div><b>${enc ? 'Ela aceitou. Pode encomendar.' : `Guardado para ${primeiro(p)}.`}</b> ${enc ? `Prazo que você deu: ${esc(p.prazo.toLowerCase())}.` : 'Só vira venda quando você confirmar a entrega.'}</div></div>` + itens() + naoH + `<div style="margin-top:16px">${zap(p, enc ? `Oi, ${p.cliente.nome.split(' ')[0]}! Sobre sua encomenda ${p.id}:` : `Oi, ${p.cliente.nome.split(' ')[0]}! Seu pedido ${p.id} está separado. Quando fica bom para você?`, 'Combinar a entrega')}</div>`) };
    const s = { entregue: 'Entregue. Já está nas suas vendas.', recusado: 'Você recusou este pedido.', cancelado: `Você cancelou ${enc ? 'a encomenda' : 'a reserva'}.`, desistiu: 'A cliente desistiu.' }[p.status];
    return { titulo: tit, h: caixa(quem(p) + `<div class="bilhete"><div><b>${s}</b>${p.motivo ? `<br>Ela leu: “${esc(p.motivo)}”` : ''}</div></div>` + itens() + naoH + `<div class="total" style="margin-top:12px">${tot ? `<span>Total</span><strong>${R(tot)}</strong>` : ''}</div>`) };
  },
  escolher: (id) => {
    const p = L.pedido(id); if (!p || p.status !== 'novo' || p.tipo !== 'pronta') return p ? rotas.pedido(id) : NAO();
    const da = L.alocar(p.linhas);
    if (!escolha || escolha.id !== id) escolha = { id, q: [...da] };
    escolha.q = escolha.q.map((q, i) => Math.min(q, da[i]));
    const q = escolha.q, tot = p.linhas.reduce((s, l, i) => s + l.valor * q[i], 0), n = q.reduce((a, b) => a + b, 0), de = p.linhas.reduce((s, l) => s + l.qtd, 0);
    return { titulo: 'Escolher itens', pe: `<div class="total"><span>${n} de ${de} itens</span><strong>${R(tot)}</strong></div><button class="bt pri cheio" data-a="reservarEscolha" data-ref="${id}">${n ? `Reservar ${n} ${n === 1 ? 'item' : 'itens'}` : 'Marque pelo menos um'}</button>`,
      h: `<div class="pg">${topo('pedido/' + id, 'Pedido')}<h1>O que você vai guardar?</h1><p>${primeiro(p)} vai ver o que deu e o que não deu.</p><ul style="margin-top:12px">${p.linhas.map((l, i) => `<li class="it"><label class="marcar"><input type="checkbox" data-a="marcar" data-ref="${i}"${q[i] ? ' checked' : ''}${da[i] ? '' : ' disabled'}>${L.mini(l)}<span class="info"><b class="t">${esc(l.nome)}</b><small>${R(l.valor)}${l.qtd > 1 ? ` cada · ela quer ${l.qtd}` : ''}</small>${da[i] < l.qtd ? `<span class="fica">${da[i] ? `Você só tem ${da[i]}` : 'Você não tem mais'}</span>` : ''}</span></label>${l.qtd > 1 && q[i] ? `<div class="linha2" style="margin:0 0 0 auto">${L.passo(q[i], l.nome, i, q[i] >= da[i])}</div>` : ''}</li>`).join('')}</ul></div>` };
  },
  recusar: (id) => {
    const p = L.pedido(id); if (!p || p.status !== 'novo') return p ? rotas.pedido(id) : NAO();
    return { titulo: 'Recusar pedido', pe: `<button class="bt pri cheio" data-a="recusarSim" data-ref="${id}">Recusar pedido</button>`, h: `<div class="pg">${topo('pedido/' + id, 'Pedido')}<h1>Por que não deu?</h1><p>${primeiro(p)} vai ler o motivo.</p><fieldset class="cp"><legend class="vh">Motivo</legend><div class="opcoes">${MOTIVOS.map((m, i) => `<label class="op"><input type="radio" name="mot" value="${i}"><span>${m}</span></label>`).join('')}</div></fieldset><div class="cp" id="outro" hidden><label for="mt">Escreva o motivo</label><textarea class="cx" id="mt" maxlength="200"></textarea></div><p class="erro" id="em" role="alert" hidden></p></div>` };
  },
  responder: (id) => {
    const p = L.pedido(id); if (!p || p.status !== 'novo' || p.tipo !== 'encomenda') return p ? rotas.pedido(id) : NAO();
    if (!resposta || resposta.id !== id) resposta = { id, l: p.linhas.map(() => ({ sim: true, v: '' })), prazo: 'Cerca de 15 dias', erros: [] };
    const r = resposta;
    return { titulo: 'Preço e prazo', pe: `<button class="bt pri azul cheio" data-a="responderSim" data-ref="${id}">Mandar para ${primeiro(p)}</button>`, h: `<div class="pg">${topo('pedido/' + id, 'Pedido')}<h1>Preço e prazo</h1><p>Só encomende depois que ela aceitar.</p><ul style="margin-top:10px">${p.linhas.map((l, i) => `<li class="it">${L.mini(l)}<div class="info"><b class="t">${l.qtd > 1 ? l.qtd + ' ' : ''}${esc(l.nome)}</b>${l.detalhe ? `<small>“${esc(l.detalhe)}”</small>` : ''}<div class="linha2">${r.l[i].sim ? `<label class="pz"><span>R$</span><input data-preco="${i}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(r.l[i].v)}" aria-label="Preço de cada: ${esc(l.nome)}"${r.erros.includes(i) ? ' aria-invalid="true" aria-describedby="er"' : ''}></label>` : '<span class="fica">Não vai dar</span>'}<button class="bt" data-a="naoTem" data-ref="${i}">${r.l[i].sim ? 'Não consigo' : 'Consigo, sim'}</button></div></div></li>`).join('')}</ul>${r.erros.length ? `<p class="erro" id="er" role="alert">${r.erros[0] === 'nada' ? 'Se não consegue nenhum item, volte e toque em “Não consigo encomendar”.' : 'Escreva o preço de cada item.'}</p>` : ''}
      <div class="cp"><label for="prazo">Em quanto tempo chega?</label><select class="cx" id="prazo">${['Cerca de 1 semana', 'Cerca de 15 dias', 'Cerca de 1 mês', 'Prazo a combinar'].map((x) => `<option${x === r.prazo ? ' selected' : ''}>${x}</option>`).join('')}</select></div></div>` };
  },
  entregue: () => {
    const p = L.pedido(feitoId); if (!p || p.status !== 'entregue') return rotas.inicio();
    return { titulo: 'Venda registrada', h: `<div class="feito"><div class="cena">${cenaPresente()}</div><div class="papel"><h1>Venda registrada</h1><p class="precao" style="margin:4px 0">${R(L.total(p))}</p><p>${L.pecas(L.aceitas(p))} para ${esc(p.cliente.nome)}. ${p.tipo === 'pronta' ? 'O estoque já foi atualizado.' : 'Era encomenda, então não mexe no estoque.'}</p><div class="pilha" style="margin-top:18px"><a class="bt pri cheio" href="#inicio">Voltar aos pedidos</a><button class="bt cheio" data-a="desfazer" data-ref="${p.id}">Desfazer entrega</button></div></div></div>` };
  },
  loja: () => {
    const ab = L.S.aberta, livre = L.livre(), todos = [...D.kits.map((x) => ['k', x]), ...D.produtos.map((x) => ['p', x])], vis = L.prontaEntrega().length;
    const msg = `Oi! Esta é a minha lojinha. Escolha o que quiser e me mande o pedido por aqui: https://${L.LINK}`;
    return { titulo: 'Minha loja · Meu Estoque', h: `<div class="pg">${topo()}<h1>Minha loja</h1>
      <label class="chave grande${ab ? '' : ' off'}" style="margin-top:14px"><span class="info"><b class="t">${ab ? 'Aberta' : 'Fechada'}</b>${ab ? 'As clientes podem pedir' : 'Ninguém consegue pedir'}</span><input type="checkbox" role="switch" data-a="abrirLoja" data-ref=""${ab ? ' checked' : ''} aria-label="Loja aberta"></label>
      <h2>Link para mandar</h2><span class="link">${L.LINK}</span><div class="bts"><button class="bt" data-a="copiar">${I.copiar}Copiar</button><a class="bt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${I.zap}Mandar no WhatsApp</a></div><a class="bt cheio" style="margin-top:8px" href="index.html">Ver como a cliente vê</a>
      <h2>Catálogo das marcas</h2><p class="dica">Peças que você encomenda.</p>${L.marcas.map((m) => `<label class="chave"><span class="info"><b class="t">${esc(m)}</b></span><input type="checkbox" role="switch" data-a="marca" data-ref="${esc(m)}"${L.S.marcasOff.includes(m) ? '' : ' checked'}></label>`).join('')}
      <h2>Pronta entrega</h2><p class="dica">${vis} de ${todos.length} aparecem agora. O que acaba some sozinho.</p>${todos.map(([t, x]) => { const n = L.disponivel(t, x.id), on = L.aparece(x.id), g = t === 'p' ? L.S.estoque[x.id] - livre[x.id] : 0; return `<label class="chave">${L.mini({ t, id: x.id })}<span class="info"><b class="t">${esc(x.nome)}</b><small>${R(L.precoDe(t, x.id))} · ${n ? `${n} na loja` : 'sem peça, não aparece'}${g ? ` · ${g} ${g > 1 ? 'reservados' : 'reservado'}` : ''}</small></span><input type="checkbox" role="switch" data-a="mostrar" data-ref="${x.id}"${on ? ' checked' : ''} aria-label="Mostrar na loja: ${esc(x.nome)}"></label>`; }).join('')}</div>` };
  },
};

function reservar(p, qs) {
  const da = L.alocar(p.linhas);
  if (p.status !== 'novo' || qs.some((q, i) => q > da[i])) { L.pintar(); return L.dizer('O estoque mudou. Confira de novo.'); }
  p.linhas.forEach((l, i) => { l.ok = qs[i]; }); p.status = 'reservado'; escolha = null; aba = 'reservados'; L.salvar(); L.ir('pedido/' + p.id);
  L.dizer(`Reservado para ${p.cliente.nome.split(/\s+/)[0]}.`);
}
const acoes = {
  aba: (k) => { aba = k; L.pintar(); document.querySelector('#tela').scrollTop = 0; },
  aprovar: (id) => { const p = L.pedido(id); reservar(p, p.linhas.map((l) => l.qtd)); },
  reservarEscolha: (id) => { if (!escolha.q.some(Boolean)) return L.dizer('Marque pelo menos um item, ou recuse o pedido.'); reservar(L.pedido(id), escolha.q); },
  mais: (i) => { const da = L.alocar(L.pedido(escolha.id).linhas); if (escolha.q[i] >= da[i]) return L.dizer('Não dá para guardar mais que isso.'); escolha.q[i]++; L.pintar(); },
  menos: (i) => { escolha.q[i] = Math.max(0, escolha.q[i] - 1); L.pintar(); },
  recusarSim: (id) => {
    const r = document.querySelector('[name=mot]:checked'), em = document.querySelector('#em'), mt = document.querySelector('#mt'), m = !r ? '' : r.value === '3' ? mt.value.trim() : MOTIVOS[r.value];
    if (!m) { em.hidden = false; em.textContent = r ? 'Escreva o motivo.' : 'Escolha um motivo.'; (r ? mt : document.querySelector('[name=mot]')).focus(); return; }
    const p = L.pedido(id); p.status = 'recusado'; p.motivo = m; L.salvar(); aba = 'novos'; L.ir('inicio'); L.dizer(`Pedido recusado. ${p.cliente.nome.split(/\s+/)[0]} vai ver o motivo.`);
  },
  naoTem: (i) => { resposta.l[i].sim = !resposta.l[i].sim; resposta.erros = []; L.pintar(); },
  responderSim: (id) => {
    const p = L.pedido(id), r = resposta, vs = r.l.map((x) => x.sim ? L.reaisDe(x.v) : 0);
    r.erros = r.l.every((x) => !x.sim) ? ['nada'] : vs.flatMap((v, i) => r.l[i].sim && !v ? [i] : []);
    if (r.erros.length) { L.pintar(); const x = document.querySelector('[aria-invalid]'); if (x) x.focus(); return; }
    p.linhas.forEach((l, i) => { l.ok = r.l[i].sim ? l.qtd : 0; l.valor = vs[i] || null; }); p.prazo = r.prazo; p.status = 'respondido'; resposta = null; L.salvar(); L.ir('pedido/' + id); L.dizer('Preço e prazo enviados.');
  },
  aceitou: (id) => { const p = L.pedido(id); p.status = 'combinado'; aba = 'reservados'; L.salvar(); L.pintar(); L.dizer('Encomenda combinada.'); },
  entregar: (id) => { const p = L.pedido(id); L.abrir(`<h2>Entregou para ${primeiro(p)}?</h2><p>Vai virar uma venda de <b>${R(L.total(p))}</b>${p.tipo === 'pronta' ? ' e as peças saem do estoque' : ''}.</p><button class="bt pri cheio" data-a="entregarSim" data-ref="${id}">Sim, entreguei</button><button class="bt cheio" data-a="fechar">Ainda não</button>`); },
  entregarSim: (id) => { const p = L.pedido(id); L.fechar(); if (!['reservado', 'combinado'].includes(p.status)) return L.pintar(); if (p.tipo === 'pronta') L.mexerEstoque(p, -1); p.status = 'entregue'; feitoId = id; aba = 'entregues'; L.salvar(); L.ir('entregue'); },
  desfazer: (id) => { const p = L.pedido(id); if (p.status !== 'entregue') return; if (p.tipo === 'pronta') L.mexerEstoque(p, 1); p.status = p.tipo === 'pronta' ? 'reservado' : 'combinado'; aba = 'reservados'; L.salvar(); L.ir('pedido/' + id); L.dizer('Entrega desfeita. Voltou a ficar reservado.'); },
  cancelar: (id) => { const p = L.pedido(id), e = p.tipo === 'encomenda'; L.abrir(`<h2>Cancelar ${e ? 'a encomenda' : 'a reserva'}?</h2><p>${e ? 'A cliente vai ver que foi cancelada.' : 'As peças voltam para a loja. A cliente vai ver que foi cancelada.'}</p><div class="cp" style="margin:12px 0"><label for="mc">Motivo para ela ler (se quiser)</label><input class="cx" id="mc" maxlength="200"></div><button class="bt pri cheio" data-a="cancelarSim" data-ref="${id}">Sim, cancelar</button><button class="bt cheio" data-a="fechar">Não, manter</button>`); },
  cancelarSim: (id) => { const p = L.pedido(id); p.motivo = document.querySelector('#mc').value.trim(); p.status = 'cancelado'; L.salvar(); L.fechar(); aba = 'reservados'; L.ir('inicio'); L.dizer(p.tipo === 'pronta' ? 'Reserva cancelada. As peças voltaram para a loja.' : 'Encomenda cancelada.'); },
  copiar: async () => { try { await navigator.clipboard.writeText('https://' + L.LINK); L.dizer('Link copiado.'); } catch { const s = getSelection(); s.selectAllChildren(document.querySelector('.link')); L.dizer('Link selecionado. Segure nele e toque em Copiar.'); } },
  fechar: () => L.fechar(),
};
document.addEventListener('change', (e) => {
  const x = e.target, a = x.dataset.a, r = x.dataset.ref, troca = (l) => x.checked ? l.filter((y) => y !== r) : [...l, r];
  if (a === 'marcar') { const da = L.alocar(L.pedido(escolha.id).linhas); escolha.q[r] = x.checked ? da[r] : 0; L.pintar(); }
  if (a === 'abrirLoja') { L.S.aberta = x.checked; L.salvar(); L.pintar(); L.dizer(x.checked ? 'Loja aberta.' : 'Loja fechada. Pedidos feitos continuam aqui.'); }
  if (a === 'mostrar') { L.S.ocultos = troca(L.S.ocultos); L.salvar(); L.pintar(); }
  if (a === 'marca') { L.S.marcasOff = troca(L.S.marcasOff); L.salvar(); L.pintar(); }
  if (x.name === 'mot') { document.querySelector('#outro').hidden = x.value !== '3'; document.querySelector('#em').hidden = true; if (x.value === '3') document.querySelector('#outro').scrollIntoView({ block: 'nearest' }); }
  if (x.id === 'prazo') resposta.prazo = x.value;
});
document.addEventListener('input', (e) => { const i = e.target.dataset.preco; if (i !== undefined) resposta.l[i].v = e.target.value; });

const ABAS = [['Vender', '../a-vitrine.html#inicio', 'sacola'], ['Pedidos', '#inicio', 'recibo'], ['Produtos', '../a-vitrine.html#produtos', 'caixas'], ['Clientes', '../a-vitrine.html#clientes', 'gente'], ['Resultado', '../a-vitrine.html#resultado', 'barras']];
const depois = (nome) => { const n = nNovos(), nav = document.querySelector('#abas'); nav.hidden = nome === 'entregue'; nav.innerHTML = ABAS.map(([t, r, i]) => `<a href="${r}"${t === 'Pedidos' ? ' class="on" aria-current="page"' : ''}><span class="ic">${I[i]}</span>${t}${t === 'Pedidos' && n ? `<span class="n">${n}<span class="vh"> novos</span></span>` : ''}</a>`).join(''); };
L.aoChegar = (p) => { depois('inicio'); L.dizer(`Chegou pedido de ${p.cliente.nome.split(/\s+/)[0]}.`); };
L.app({ rotas, acoes, depois });
})();
