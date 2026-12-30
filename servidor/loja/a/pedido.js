// Acompanhar o pedido, pagar e "Meus pedidos".
import { I } from './icones.js';
import { S, G, meusVisiveis, V, api, esc, R, texto, inteiro, lista, ID_PEDIDO, peca, mini, volta, bilhete, botaoZap, temZap, tem, manterLugar, esqueleto, carregarLoja, quando, nomeLoja, desistir, SO_PECAS, pintar, rota, dizer, slug } from './base.js';
import { qrSvg } from './qr.js';

const pedidos = {};   // id -> { d, erro }
const pagar = {};     // id -> o que a pessoa esta fazendo no pagamento; o e-mail so existe aqui

function arrumar(v) {
  const p = v.pagamento && typeof v.pagamento === 'object' ? v.pagamento : {};
  const c = texto(p.direto?.copiaECola), direto = c && c.length <= 400 && inteiro(p.direto.valor) > 0 ? { copiaECola: c, valor: p.direto.valor, nome: texto(p.direto.nome) } : null;
  return {
    id: texto(v.id), numero: inteiro(v.numero), criado: texto(v.criado), entrega: v.entrega, estado: texto(v.estado), motivo: texto(v.motivo), reservaAte: texto(v.reservaAte), combinado: texto(v.combinado).trim(), total: inteiro(v.total),
    itens: lista(v.itens).map((i) => ({ t: i.t === 'k' ? 'k' : 'p', id: texto(i.id), nome: texto(i.nome), tipo: texto(i.tipo), desenho: texto(i.desenho), qtd: inteiro(i.qtd, 1), aprovada: Number.isInteger(i.aprovada) ? i.aprovada : null, preco: inteiro(i.preco),
      itens: lista(i.itens).map((c) => ({ id: texto(c.id), nome: texto(c.nome), tipo: texto(c.tipo), desenho: texto(c.desenho) })) })),
    pagamento: { ligado: p.ligado === true, estado: texto(p.estado) || 'nenhum', forma: p.forma === 'pix' ? 'pix' : p.forma === 'cartao' ? 'cartao' : null, valor: inteiro(p.valor), analise: p.analise === true, direto },
  };
}

const parcial = (d) => d.itens.some((i) => (i.aprovada ?? 0) < i.qtd);
const comoVai = (d) => (d.entrega === 'entregar' ? 'a entrega' : 'a retirada');
export function situacao(d) {
  const motivo = d.motivo ? `A ${V()} explicou: “${d.motivo}”` : `Fale com a ${V()} se quiser entender melhor.`;
  const mapa = {
    novo: [`Esperando a ${V()}`, 'Ela ainda vai confirmar se separa as peças. Nada foi pago.', 'var(--aviso)'],
    aprovado: parcial(d) ? ['Parte foi reservada', `Uma parte não deu. O resto está guardado para você. Combine ${comoVai(d)} com a ${V()}.`, 'var(--agua)'] : ['Reservado para você', `Está guardado com a ${V()}. Combine ${comoVai(d)} com ela.`, 'var(--agua)'],
    entregue: ['Entregue', `Tudo certo. A ${V()} agradece!`, 'var(--pistache)'],
    recusado: ['Não deu desta vez', motivo, 'var(--cerejaClaro)'],
    cancelado: ['Pedido cancelado', motivo, 'var(--cerejaClaro)'],
  };
  return tem(mapa, d.estado) ? mapa[d.estado] : ['Seu pedido', `Fale com a ${V()} para saber como está.`, 'var(--cinza)'];
}

/* ---------- buscar e atualizar sozinho ---------- */
let atual = '', timer;
export async function buscar(id) {
  try {
    const antes = pedidos[id]?.d, d = arrumar(await api(`/v1/acompanhar/${id}`));
    pedidos[id] = { d, erro: '' };
    // codigo novo (valor ou chave): o "copiado" era do antigo
    if (pagar[id] && antes?.pagamento.direto?.copiaECola !== d.pagamento.direto?.copiaECola) pagar[id].copiado = '';
    if (antes && atual === id) {
      if (d.pagamento.estado !== antes.pagamento.estado && d.pagamento.estado === 'pago') dizer('Pagamento confirmado. Pago.');
      else if (d.estado !== antes.estado) dizer(situacao(d)[0]);
    }
  } catch (e) {
    // sem internet na atualizacao: continua mostrando o que ja tinha
    pedidos[id] = { d: e.codigo === 'pedido' ? null : pedidos[id]?.d || null, erro: e.codigo };
  }
}
const pixValendo = (id) => pagar[id]?.pix && Date.now() < Date.parse(pagar[id].pix.expira);
const espera = (id) => (pixValendo(id) || (pedidos[id]?.d?.pagamento.estado === 'esperando' && !pagar[id]?.pix) ? 5000 : 20000);
async function rodar() {
  clearTimeout(timer);
  const id = atual;
  if (!id || document.visibilityState !== 'visible') return;
  await buscar(id);
  if (atual !== id) return;
  pintar();
  clearTimeout(timer); timer = setTimeout(rodar, espera(id));
}
export function seguir(id) {
  const novo = ID_PEDIDO.test(id) ? id : '';
  if (novo === atual) return;
  atual = novo; clearTimeout(timer);
  rodar();
}
export const voltouAVer = () => rodar();

/* ---------- pagamento ---------- */
// enganos comuns no final do e-mail; a troca so acontece se ela tocar no botao
const TROCADOS = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'hotmial.com': 'hotmail.com', gmail: 'gmail.com', hotmail: 'hotmail.com', outlook: 'outlook.com', yahoo: 'yahoo.com', icloud: 'icloud.com' };
export function conferirEmail(v) {
  const e = v.trim(), [, nome = '', dom = ''] = /^([^\s@]+)@([^\s@]+)$/.exec(e) || [];
  const d = dom.toLowerCase(), certo = dom && ((tem(TROCADOS, d) ? TROCADOS[d] : '') || (/\.con$/i.test(dom) ? dom.slice(0, -1) + 'm' : ''));
  const erro = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? '' : dom && !dom.includes('.') ? 'Faltou o .com no final do e-mail.' : 'Escreva um e-mail. Exemplo: nome@exemplo.com';
  return { erro, sugestao: certo ? `${nome}@${certo}` : '' };
}
export const botaoSugestao = (ref, s) => (s ? `<p class="dica sugestao" id="s-email"><button type="button" class="bt cheio" data-a="usarEmail" data-ref="${ref}">Usar ${esc(s)}</button></p>` : '');
/** O que se sabe do e-mail depois que ela saiu do campo (ou escreveu). */
export const emailDo = (ref) => pg(ref);
/** Tentar de novo: esquece a resposta ruim, e a tela volta a procurar na mesma hora. */
export const esquecer = (id) => { delete pedidos[id]; };
const pg = (id) => (pagar[id] ||= { etapa: '', email: '', pix: null, erro: '', erroEmail: '', sugestao: '', copiado: '' });
const FORMA = { pix: ' com Pix', cartao: ' com cartão' };

const soPecas = (d) => (d.entrega === 'entregar' ? `<p class="dica">${SO_PECAS}</p>` : '');
function blocoPagamento(d) {
  const p = d.pagamento, estado = p.estado;
  // pedido que nao vai acontecer: o dinheiro tem de voltar
  if (estado === 'pago' && (d.estado === 'recusado' || d.estado === 'cancelado')) return bilhete(`<h2>Você pagou ${R(p.valor || d.total)}.</h2><p>Este pedido não vai acontecer. A ${esc(V())} precisa devolver o dinheiro. Fale com ela.</p>`, 'amarelo', I.alerta);
  if (estado === 'pago') return `<section class="pagamento pago"><h2>${I.certo}Pago</h2><p><b>${R(p.valor || d.total)}</b>${FORMA[p.forma] || ''}. A ${esc(V())} vê o pagamento. Não precisa pagar de novo.</p>${p.valor > d.total ? `<p><b>Isso é mais que o total de ${R(d.total)}.</b> Fale com a ${esc(V())} para ela devolver a diferença.</p>` : ''}${soPecas(d)}</section>`;
  if (estado === 'devolvido') {
    const aviso = bilhete(`<h2>Dinheiro devolvido</h2><p>A ${esc(V())} devolveu o pagamento pelo Mercado Pago. Se tiver dúvida, fale com ela.</p>`, 'amarelo');
    // o pedido continua de pe: ela pode pagar de novo, direto
    return d.estado === 'aprovado' && p.direto ? aviso + blocoPixDireto(d) : aviso;
  }
  if (estado === 'contestado') return bilhete(`<h2>Pagamento contestado</h2><p>O pagamento está sendo contestado no Mercado Pago. Fale com a ${esc(V())}.</p>`, 'ruim', I.alerta);
  if (d.estado !== 'aprovado') return '';
  if (p.direto && !p.analise) return blocoPixDireto(d);
  if (!p.ligado || d.total <= 0) return `<p class="dica">Você paga direto para a ${esc(V())}, na entrega.</p>`;

  const pixDireto = S.loja?.pixDireto === true;
  if (p.analise) return `<section class="pagamento" aria-labelledby="h-pagar"><h2 id="h-pagar">Pagamento</h2><div class="total"><span>Total</span><strong>${R(d.total)}</strong></div>${bilhete('<b>Cartão em análise.</b> O Mercado Pago está conferindo o pagamento. Não pague de novo: esta tela muda sozinha quando sair a resposta.', 'amarelo', I.relogio)}${soPecas(d)}</section>`;

  const x = pg(d.id), ref = d.id;
  // a vendedora mudou o que aprovou: o codigo antigo cobra outro valor
  if (x.pix && x.pix.valor !== d.total) x.pix = null;
  const direto = `<p class="dica">Você também pode pagar direto para a ${esc(V())}, na entrega.</p>${soPecas(d)}`;
  const cabeca = `<section class="pagamento" aria-labelledby="h-pagar"><h2 id="h-pagar">Pagamento</h2><div class="total"><span>Total</span><strong>${R(d.total)}</strong></div>`;
  if (x.erro === 'pagamento') return `${cabeca}${bilhete(`<b>O pagamento pela internet não está funcionando agora.</b> Tente de novo daqui a pouco, ou combine o pagamento com a ${esc(V())}.`, 'ruim', I.alerta, ' role="alert"')}<div class="pilha"><button type="button" class="bt pri cheio" data-a="pagarDeNovo" data-ref="${ref}">Tentar de novo</button>${botaoZap(S.loja?.whatsapp, `Oi, ${V()}! Quero combinar o pagamento do pedido ${d.numero}.`, `Combinar com a ${V()}`)}</div></section>`;
  const aviso = x.erro ? bilhete(FALHAS()[x.erro] || NAO_DEU, 'ruim', I.alerta, ' role="alert"') : '';

  if (x.pix && !pixValendo(d.id)) return `${cabeca}${aviso}${bilhete('<b>Este Pix venceu.</b> Gere outro para pagar.', 'amarelo', I.relogio)}<div class="pilha"><button type="button" class="bt pri cheio" data-a="gerarPix" data-ref="${ref}"${x.etapa === 'gerando' ? ' aria-disabled="true"' : ''}>${x.etapa === 'gerando' ? 'Gerando…' : 'Gerar outro Pix'}</button></div>${direto}</section>`;
  if (x.pix) return `${cabeca}<div class="pix"><img class="qr" src="data:image/png;base64,${x.pix.qr}" width="240" height="240" alt="Código QR do Pix. Se estiver no mesmo celular, use o botão de copiar.">
    ${botaoCopiar(ref)}
    ${copiado(x)}
    ${campoCodigo(x.pix.copiaECola)}
    <p><b>Vale até ${esc(quando(x.pix.expira).toLowerCase())}.</b></p>
    ${bilhete('<b>Esperando o pagamento…</b> Esta tela muda sozinha quando o pagamento chegar.', 'amarelo', I.relogio)}<button type="button" class="bt txt cheio" data-a="voltarPagar" data-ref="${ref}">Escolher outro jeito</button></div>${direto}</section>`;
  if (x.etapa === 'email' || x.etapa === 'gerando') return `${cabeca}${aviso}<form data-form="pix" data-ref="${ref}" novalidate><div class="cp"><label for="email">Seu e-mail</label><input class="cx" id="email" type="text" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120" value="${esc(x.email)}"${x.erroEmail ? ' aria-invalid="true" aria-describedby="e-email d-email"' : ' aria-describedby="d-email"'}>${x.erroEmail ? `<p class="erro" id="e-email">${x.erroEmail}</p>` : ''}${x.etapa === 'gerando' ? '' : botaoSugestao(ref, x.sugestao)}<p class="dica" id="d-email">O Mercado Pago exige um e-mail para gerar o Pix.</p></div>
    <div class="pilha"><button type="submit" class="bt pri cheio" data-a="gerarPix" data-ref="${ref}"${x.etapa === 'gerando' ? ' aria-disabled="true"' : ''}>${x.etapa === 'gerando' ? 'Gerando…' : 'Gerar Pix'}</button>${x.etapa === 'gerando' ? '<p class="dica" role="status">Gerando o Pix. Pode levar alguns segundos.</p>' : ''}${x.etapa === 'gerando' ? '' : `<button type="button" class="bt txt cheio" data-a="voltarPagar" data-ref="${ref}">Escolher outro jeito</button>`}</div></form>${direto}</section>`;
  const abrindo = x.etapa === 'abrindo';
  // com a chave dela cadastrada o Mercado Pago nao faz mais Pix: sobra o cartao
  if (pixDireto) return `${cabeca}${aviso}${estado === 'esperando' && p.forma === 'cartao' ? bilhete(CARTAO_ESPERANDO, 'amarelo', I.relogio) : ''}<div class="pilha"><button type="button" class="bt cheio" data-a="pagarCartao" data-ref="${ref}"${abrindo ? ' aria-disabled="true"' : ''}>${abrindo ? 'Abrindo…' : 'Pagar com cartão'}</button></div>
    <p class="dica">O cartão abre a página segura do Mercado Pago. Para pagar por Pix, fale com a ${esc(V())}.</p>${direto}</section>`;
  return `${cabeca}${aviso}${estado === 'esperando' ? bilhete(p.forma === 'pix' ? '<b>Há um Pix esperando.</b> Toque em Pagar com Pix para ver o código de novo. Se escolher cartão, esse código deixa de valer.' : '<b>Esperando o cartão.</b> Se você já pagou, aguarde: esta tela muda sozinha. Se não terminou, abra o cartão de novo ou pague com Pix.', 'amarelo', I.relogio) : ''}
    <div class="pilha"><button type="button" class="bt pri cheio" data-a="abrirPix" data-ref="${ref}">Pagar com Pix</button><button type="button" class="bt cheio" data-a="pagarCartao" data-ref="${ref}"${abrindo ? ' aria-disabled="true"' : ''}>${abrindo ? 'Abrindo…' : 'Pagar com cartão'}</button></div>
    <p class="dica">O cartão abre a página segura do Mercado Pago.</p>${direto}</section>`;
}

const FALHAS = () => ({ rede: '<b>Sem internet.</b> Confira a conexão e toque de novo.', muitos: `<b>Foram muitas tentativas neste pedido.</b> Tente de novo em 24 horas, ou combine o pagamento com a ${esc(V())}.` });
const NAO_DEU = '<b>Não deu certo agora.</b> Toque de novo daqui a pouco.';
let desenhado = { c: '', svg: '' };
/** O desenho do QR custa um pouco: refaz so quando o codigo muda. */
function desenhoQr(c) {
  if (desenhado.c !== c) desenhado = { c, svg: qrSvg(c, 'Código QR do Pix. Se estiver no mesmo celular, use o botão de copiar.') };
  return desenhado.svg;
}
const copiado = (x) => `<p class="copiado" role="status">${x.copiado === 'sim' ? 'Código copiado. Abra o aplicativo do seu banco e escolha Pix copia e cola.' : x.copiado === 'nao' ? 'Não deu para copiar sozinho. Toque e segure no código abaixo para copiar.' : ''}</p>`;
const campoCodigo = (c) => `<label for="codigo">Código Pix copia e cola</label><textarea class="cx" id="codigo" readonly rows="3">${esc(c)}</textarea>`;
const botaoCopiar = (ref) => `<button type="button" class="bt pri cheio" data-a="copiar" data-ref="${ref}">${I.copiar}Copiar código Pix</button>`;

const CARTAO_ESPERANDO = '<b>Há um cartão esperando.</b> Se você já pagou com cartão, não pague de novo.';
/** Pix na chave da vendedora: nao passa pelo Mercado Pago, e ela quem confere e marca. O cartao continua, se ligado. */
function blocoPixDireto(d) {
  const p = d.pagamento, { copiaECola, valor, nome } = p.direto, x = pg(d.id), ref = d.id, v = esc(V());
  const cabeca = `<section class="pagamento" aria-labelledby="h-pagar"><h2 id="h-pagar">Pagamento</h2><div class="total"><span>Total</span><strong>${R(d.total)}</strong></div>`;
  const depois = `<p class="dica">Se preferir, não faça o Pix e pague na entrega.</p>${soPecas(d)}`;
  const esperando = p.estado === 'esperando' && p.forma === 'cartao' ? bilhete(CARTAO_ESPERANDO, 'amarelo', I.relogio) : '';
  const erro = !p.ligado || !x.erro ? '' : bilhete(x.erro === 'pagamento' ? '<b>O cartão não está funcionando agora.</b> Pague com Pix, ou tente o cartão mais tarde.' : FALHAS()[x.erro] || NAO_DEU, 'ruim', I.alerta, ' role="alert"');
  const abrindo = x.etapa === 'abrindo';
  const cartao = p.ligado ? `<button type="button" class="bt cheio" data-a="pagarCartao" data-ref="${ref}"${abrindo ? ' aria-disabled="true"' : ''}>${abrindo ? 'Abrindo…' : 'Pagar com cartão'}</button>` : '';
  const dicaCartao = p.ligado ? '<p class="dica">O cartão abre a página segura do Mercado Pago.</p>' : '';
  if (x.etapa !== 'direto') return `${cabeca}${erro}${esperando}
    <div class="pilha"><button type="button" class="bt pri cheio" data-a="pixDireto" data-ref="${ref}">Pagar com Pix</button>${cartao}</div><p class="dica">Já fez o Pix? Não pague de novo: espere a ${v} confirmar.</p>${dicaCartao}${depois}</section>`;
  return `${cabeca}${esperando}<div class="pix">${desenhoQr(copiaECola)}
    ${nome ? `<p class="nome-banco">No banco, deve aparecer o nome <b>${esc(nome)}</b>. Ele pode aparecer mais completo. Se for de outra pessoa, não pague e fale com a ${v}.</p>` : ''}
    <p class="como">Neste celular: copie o código, abra o aplicativo do banco e cole em Pix copia e cola.</p>
    ${botaoCopiar(ref)}
    ${copiado(x)}
    ${campoCodigo(copiaECola)}
    ${temZap() ? botaoZap(S.loja.whatsapp, `Oi, ${V()}! Já paguei o pedido ${d.numero} por Pix: ${R(valor)}.`, `Já paguei, avisar a ${V()}`, 'avisar') : ''}
    ${bilhete(`<b>Já pagou? Não pague de novo.</b> A ${v} confere no banco e marca como pago. Pode demorar um pouco. Esta tela muda quando ela marcar.`, 'amarelo', I.relogio)}${p.ligado ? `<button type="button" class="bt txt cheio" data-a="voltarPagar" data-ref="${ref}">Escolher outro jeito</button>` : ''}</div>${depois}</section>`;
}

async function falhou(id, e) {
  const x = pg(id);
  x.etapa = x.etapa === 'gerando' ? 'email' : '';
  if (e.codigo === 'email') { x.erroEmail = 'Confira o e-mail. Exemplo: nome@exemplo.com'; return; }
  if (e.codigo === 'pago' || e.codigo === 'analise' || e.codigo === 'estado' || e.codigo === 'pedido') { x.etapa = ''; x.pix = null; if (e.codigo === 'estado') await carregarLoja(); await buscar(id); return; }
  x.erro = ['pagamento', 'rede', 'muitos'].includes(e.codigo) ? e.codigo : 'servidor';
}
function urlDoMercadoPago(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.username && !x.password && /(^|\.)mercadopago\.com(\.br)?$/.test(x.hostname) ? x.href : '';
  } catch { return ''; }
}

export const acoesPagamento = {
  abrirPix: (id) => { const x = pg(id); x.etapa = 'email'; x.erro = ''; pintar(); document.querySelector('#email')?.focus(); },
  voltarPagar: (id) => { const x = pg(id); x.etapa = ''; x.pix = null; x.erro = x.erroEmail = x.copiado = ''; pintar(); },
  pixDireto: (id) => { const x = pg(id); x.etapa = 'direto'; x.erro = x.copiado = ''; pintar(); document.querySelector('[data-a=copiar]')?.focus({ preventScroll: true }); document.querySelector('.pagamento')?.scrollIntoView({ block: 'start' }); },
  pagarDeNovo: (id) => { const x = pg(id); x.erro = ''; x.etapa = ''; pintar(); },
  async gerarPix(id) {
    const x = pg(id);
    if (x.etapa === 'gerando') return;
    x.email = x.email.trim();
    ({ erro: x.erroEmail, sugestao: x.sugestao } = conferirEmail(x.email));
    if (x.erroEmail) { x.etapa = 'email'; pintar(); document.querySelector('#email')?.focus(); return; }
    x.etapa = 'gerando'; x.erro = ''; pintar();
    try {
      const r = await api(`/v1/acompanhar/${id}/pix`, { email: x.email });
      if (!/^[A-Za-z0-9+/=]+$/.test(r.qr) || !texto(r.copiaECola)) throw { codigo: 'servidor' };
      x.pix = { qr: r.qr, copiaECola: r.copiaECola, expira: texto(r.expira), valor: inteiro(r.valor) }; x.etapa = ''; x.copiado = '';
      dizer('Pix pronto. Copie o código ou leia o QR.');
    } catch (e) { await falhou(id, e); }
    pintar();
    if (atual === id) rodar();
  },
  usarEmail(id) {
    const x = pg(id);
    if (!x.sugestao) return;
    x.email = x.sugestao; x.erroEmail = x.sugestao = ''; pintar();
    document.querySelector('#tela [type=submit][data-a=gerarPix]')?.focus({ preventScroll: true });
  },
  async pagarCartao(id) {
    const x = pg(id);
    if (x.etapa === 'abrindo') return;
    x.etapa = 'abrindo'; x.erro = ''; x.pix = null; pintar();
    try {
      const url = urlDoMercadoPago((await api(`/v1/acompanhar/${id}/cartao`, {})).url);
      if (!url) throw { codigo: 'servidor' };
      location.assign(url);
    } catch (e) { await falhou(id, e); pintar(); }
  },
  async copiar(id) {
    const x = pg(id), codigo = x.etapa === 'direto' ? pedidos[id]?.d?.pagamento.direto?.copiaECola : x.pix?.copiaECola;
    if (!codigo) return;
    let ok = false;
    try { await navigator.clipboard.writeText(codigo); ok = true; } catch {
      const c = document.querySelector('#codigo'); c.select();
      try { ok = document.execCommand('copy'); } catch { /* fica a instrucao para copiar na mao */ }
    }
    x.copiado = ok ? 'sim' : 'nao';
    pintar();
    dizer(ok ? 'Código copiado. Agora abra o aplicativo do banco.' : 'Não deu para copiar. Segure o dedo no código.');
    if (!ok) document.querySelector('#codigo')?.select();
  },
};
export const digitouEmail = (ref, v) => { pg(ref).email = v; };
/** Voltando da pagina do cartao pelo botao do celular, o botao nao fica preso em "Abrindo". */
export const soltarCartao = () => { for (const x of Object.values(pagar)) if (x.etapa === 'abrindo') x.etapa = ''; };

/* ---------- telas ---------- */
const PASSOS = () => ['Pedido enviado', `${V()} confirma`, 'Reservado para você', 'Entrega'];
function passos(d) {
  const feito = { novo: 1, aprovado: 3, entregue: 4 }[d.estado];
  if (!feito) return '';
  return `<h2>Andamento</h2><ol class="passos">${PASSOS().map((n, i) => { const c = i < feito ? 'foi' : i === feito ? 'agora' : ''; return `<li class="${c}"${c === 'agora' ? ' aria-current="step"' : ''}><span class="bola">${c === 'foi' ? I.certo : ''}</span><div><b>${esc(n)}</b>${c === 'foi' ? '<span class="vh">, feito</span>' : ''}${c === 'agora' ? '<small>Esperando</small>' : ''}</div></li>`; }).join('')}</ol>`;
}
export const comFoto = (i) => ({ ...i, foto: peca(`${i.t}:${i.id}`)?.foto || '' });
const linhaItem = (i, q, comPreco) => `<li class="it centro">${mini(comFoto(i))}<div class="info"><b class="t">${q > 1 ? q + ' ' : ''}${esc(i.nome)}</b></div>${comPreco ? `<span class="dir">${R(i.preco * q)}</span>` : ''}</li>`;

/** O que ja se sabe de um pedido deste aparelho. */
export const registro = (id) => pedidos[id];
export function telaPedido(id) {
  const meu = G.meus.some((p) => p.id === id) || S.idsConta.has(id), topo = volta(meu ? 'pedidos' : 'inicio', meu ? 'Meus pedidos' : 'Loja');
  const reg = ID_PEDIDO.test(id) ? pedidos[id] : { d: null, erro: 'pedido' };
  const titulo = 'Seu pedido · ' + nomeLoja();
  if (!reg?.d) {
    const cab = volta(meu ? 'pedidos' : 'inicio', meu ? 'Meus pedidos' : 'Loja');
    if (!reg) return { titulo, esq: 'pedido', topo: cab, h: esqueleto('pedido').replace(/<div class="topo">.*?<\/div>/s, () => cab) };
    if (reg.erro === 'pedido') return { titulo, h: `<div class="pg">${topo}<div class="vazio"><h1>Não encontramos este pedido</h1><p>O link pode estar incompleto, ou o pedido é antigo e já foi apagado.</p><a class="bt pri" href="#inicio">Ir para a loja</a></div></div>` };
    return { titulo, h: `<div class="pg">${topo}<div class="vazio"><h1>${reg.erro === 'rede' ? 'Sem internet' : 'A loja não respondeu'}</h1><p>${reg.erro === 'rede' ? 'Quando a internet voltar, o pedido aparece aqui.' : 'Tente de novo daqui a pouco.'}</p><button type="button" class="bt pri" data-a="rever" data-ref="${id}">Tentar de novo</button></div></div>` };
  }
  const d = reg.d, [t, s, cor] = situacao(d), decidiu = d.estado === 'aprovado' || d.estado === 'entregue';
  const vai = decidiu ? d.itens.filter((i) => i.aprovada !== 0) : d.itens;
  const nao = decidiu ? d.itens.filter((i) => i.aprovada !== null && i.aprovada < i.qtd) : [];
  const ate = d.estado === 'aprovado' && d.reservaAte && !Number.isNaN(Date.parse(d.reservaAte)) ? new Date(d.reservaAte).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  return { titulo: `Pedido ${d.numero} · ${t}`, h: `<div class="pg">${topo}<div class="situ" style="--c:${cor}"><span class="rot">Pedido ${d.numero}</span><h1>${esc(t)}</h1><p>${esc(s)}</p>${ate ? `<p><b>Guardado até ${esc(ate)}.</b></p>` : ''}</div>
    ${reg.erro ? bilhete(reg.erro === 'rede' ? '<b>Sem internet.</b> Esta tela atualiza quando a conexão voltar.' : '<b>A loja não respondeu.</b> Vamos tentar de novo sozinhos.', 'amarelo', I.alerta) : ''}
    ${d.combinado && ['novo', 'aprovado'].includes(d.estado) ? bilhete(`<b>${d.entrega === 'entregar' ? 'Entrega' : 'Retirada'}:</b> ${esc(d.combinado)}`) : ''}
    ${blocoPagamento(d)}
    <h2>${decidiu && nao.length ? 'Guardado para você' : 'Itens'}</h2><ul>${vai.map((i) => linhaItem(i, decidiu ? i.aprovada ?? i.qtd : i.qtd, true)).join('')}</ul>
    ${d.estado === 'recusado' || d.estado === 'cancelado' ? '' : `<div class="total soma"><span>Total</span><strong>${R(d.total)}</strong></div>`}${d.estado === 'novo' && (d.pagamento.ligado || S.loja?.pixDireto) ? soPecas(d) : ''}
    ${nao.length ? `<h2>Não deu</h2><ul>${nao.map((i) => linhaItem(i, i.qtd - i.aprovada, false)).join('')}</ul>` : ''}
    ${passos(d)}${['novo', 'aprovado', 'entregue'].includes(d.estado) ? `<div class="direito">${desistir()}</div>` : ''}<div class="pilha acoes">${botaoZap(S.loja?.whatsapp, `Oi, ${V()}! É sobre o meu pedido ${d.numero}.`, `Falar com a ${V()}`)}${['recusado', 'cancelado', 'entregue'].includes(d.estado) && S.loja?.aberta ? '<a class="bt cheio" href="#inicio">Ver outras peças</a>' : ''}</div></div>` };
}

export function telaMeus() {
  const cartao = (m) => {
    const reg = pedidos[m.id], d = reg?.d;
    const t = d ? situacao(d)[0] : reg?.erro === 'pedido' ? 'Pedido antigo, já apagado' : reg ? 'Sem atualizar agora' : 'Atualizando…';
    return `<li><a class="cart" href="#pedido/${m.id}"><span class="l1"><b>${esc(t)}</b>${I.volta}</span><small>Pedido ${m.numero}${m.criado ? ' · ' + esc(quando(m.criado)) : ''}</small>${d ? `<span class="minis">${d.itens.slice(0, 3).map((i) => mini(comFoto(i))).join('')}<span class="preco">${R(d.total)}</span></span>` : ''}</a></li>`;
  };
  return { titulo: 'Meus pedidos · ' + nomeLoja(), h: `<div class="pg">${volta('inicio', 'Loja')}<h1>Meus pedidos</h1>${G.meus.length ? `<ul>${G.meus.map(cartao).join('')}</ul>` : '<p class="nada">Você ainda não fez pedido neste celular.</p>'}</div>` };
}
export async function buscarMeus(n = 10) {
  await Promise.all(meusVisiveis().slice(0, n).map((m) => buscar(m.id)));
  if (['pedidos', 'inicio', 'conta'].includes(rota()[0])) manterLugar(pintar);
}
export const ativo = () => { const m = G.meus[0], d = m && pedidos[m.id]?.d; return d && ['novo', 'aprovado'].includes(d.estado) ? d : null; };
