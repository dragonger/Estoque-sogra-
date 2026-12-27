// Conversa com o servidor da loja. Um ciclo por vez: pedidos novos, mudancas de estado, pagamentos, vitrine, fotos.
// O app e a fonte da verdade: pedido ja gravado nunca e regravado daqui. O que ja foi enviado fica em config.lojaSync.
import { dados, gravar, foto, epoca, aoGravar } from './banco.js';
import * as L from './loja.js';

const ESPERA = 20000, ESPERA_FOTO = 45000, FOTO_MAX = 900000;
const VAZIO = () => ({ cursor: 0, enviados: {}, vitrine: '', cursorPagos: 0, pagos: {} });
export const estadoSync = () => ({ ...VAZIO(), ...dados.config.lojaSync });

/** como: null, 'enviando', 'ok', 'semRede' ou 'erro'. A chave recusada fica gravada em lojaSync.recusada. */
export const situacao = { como: null, quando: null };
let ouvintes = { aoMudar() {}, aoEstado() {} };
function dizer(como) {
  situacao.como = como;
  if (como === 'ok') situacao.quando = new Date();
  ouvintes.aoEstado();
}

class Falha extends Error { constructor(status) { super('servidor ' + status); this.status = status; } } // 0 = sem rede

async function chamar(loja, caminho, { metodo = 'GET', corpo, bytes, espera = ESPERA } = {}) {
  const parar = new AbortController(), t = setTimeout(() => parar.abort(), espera);
  try {
    const r = await fetch(loja.url + caminho, {
      method: metodo, signal: parar.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { authorization: `Bearer ${loja.slug}.${loja.chave}`, ...(corpo ? { 'content-type': 'application/json' } : bytes ? { 'content-type': 'application/octet-stream' } : {}) },
      body: corpo ?? bytes,
    });
    if (!r.ok) throw new Falha(r.status);
    return await r.json();
  } catch (e) {
    throw e instanceof Falha ? e : new Falha(0);
  } finally { clearTimeout(t); }
}
// erro que so vale para este envio: os outros continuam
const soDeste = (e) => e instanceof Falha && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429;

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const resumoDe = async (v) => hex(await crypto.subtle.digest('SHA-256', typeof v === 'string' ? new TextEncoder().encode(v) : v));
const bytesDe = (dataUrl) => Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const hashes = new Map(); // produtoId -> { foto, hash, bytes }

const conjunto = () => ({ produtos: [...dados.produtos.values()], kits: [...dados.kits.values()], pedidos: [...dados.pedidos.values()] });
const gravarSync = (mudar, junto = {}) => gravar({ ...junto, config: { lojaSync: mudar(estadoSync()) } });

async function ciclo() {
  const loja = dados.config.loja;
  if (!loja || estadoSync().recusada) return;
  if (navigator.onLine === false) return dizer('semRede');
  const vez = epoca, chave = loja.url + loja.slug + loja.chave;
  // ainda e a mesma loja e ninguem restaurou um backup no meio do caminho?
  const vale = () => { const a = dados.config.loja; return !!a && vez === epoca && a.url + a.slug + a.chave === chave; };
  const pedir = async (caminho, o) => { try { return await chamar(loja, caminho, o); } finally { if (!vale()) throw new Falha(-1); } };
  dizer('enviando');
  try {
    await buscarPedidos(pedir);
    await enviarEstados(pedir);
    await buscarPagamentos(pedir);
    await publicar(pedir, vale);
    dizer('ok');
  } catch (e) {
    if (!vale()) return dizer(null);
    if (e.status === 401) await gravarSync((s) => ({ ...s, recusada: true }));
    else if (!(e instanceof Falha)) console.error('loja:', e.message);
    dizer(e.status === 0 ? 'semRede' : 'erro');
    if (e.status === 401) ouvintes.aoMudar({});
  }
}

async function buscarPedidos(pedir) {
  const chegaram = [];
  for (let pagina = 0; pagina < 100; pagina++) {
    const antes = estadoSync().cursor, r = await pedir(`/v1/minha/pedidos?depois=${antes}`);
    // daqui ate gravar nao ha espera: ninguem muda os pedidos no meio
    const porLoja = new Map([...dados.pedidos.values()].filter((p) => p.loja).map((p) => [p.loja.id, p]));
    const novos = [], reenviar = {};
    let cursor = antes;
    for (const x of Array.isArray(r.pedidos) ? r.pedidos : []) {
      if (Number.isInteger(x?.seq) && x.seq > cursor) cursor = x.seq;
      const meu = porLoja.get(x?.id);
      // conhecido so reaparece quando a leitura recomeca (backup recuperado, loja religada): vale o estado daqui
      if (meu) { if (x.estado !== meu.estado) reenviar[meu.id] = 0; continue; }
      const p = L.pedidoDaLoja(x, { clientes: [...dados.clientes.values()], pedidos: [...dados.pedidos.values(), ...novos] });
      // ja veio recusado ou cancelado: o servidor sabe, nao ha o que enviar e o link vale
      if (p) { novos.push(p); porLoja.set(p.loja.id, p); if (p.estado !== 'novo') reenviar[p.id] = p.rev; }
    }
    if (cursor === antes && !novos.length) break;
    await gravarSync((s) => ({ ...s, cursor, enviados: { ...s.enviados, ...reenviar } }), { pedidos: novos });
    chegaram.push(...novos.filter((p) => p.estado === 'novo'));
    if (!r.mais || cursor === antes) break;
  }
  if (chegaram.length) ouvintes.aoMudar({ chegaram });
}

async function enviarEstados(pedir) {
  let mudou = false;
  for (const p of [...dados.pedidos.values()]) {
    // pedido que ela nunca mexeu (rev 1) nao precisa ser enviado
    if (!p.loja || !(p.rev > (estadoSync().enviados[p.id] ?? 1))) continue;
    const rev = p.rev;
    let apagado = false;
    try { await pedir(`/v1/minha/pedidos/${encodeURIComponent(p.loja.id)}`, { metodo: 'PUT', corpo: JSON.stringify(L.resumo(p)) }); }
    catch (e) {
      if (!soDeste(e)) throw e;
      if (e.status !== 404) continue; // 404: o servidor ja apagou este pedido antigo
      apagado = true;
    }
    await gravarSync((s) => ({ ...s, enviados: { ...s.enviados, [p.id]: rev }, ...(apagado ? { apagados: { ...s.apagados, [p.id]: true } } : {}) }));
    mudou = true;
  }
  // o link do pedido so entra na mensagem depois daqui
  if (mudou) ouvintes.aoMudar({ enviou: true });
}

async function buscarPagamentos(pedir) {
  let mudou = false;
  for (let pagina = 0; pagina < 100; pagina++) {
    const antes = estadoSync().cursorPagos;
    let r;
    try { r = await pedir(`/v1/minha/pagamentos?depois=${antes}`); } catch (e) { if (soDeste(e)) break; throw e; }
    const lista = Array.isArray(r.pagamentos) ? r.pagamentos : [];
    const cursorPagos = lista.reduce((m, x) => (Number.isInteger(x?.seq) && x.seq > m ? x.seq : m), antes);
    if (cursorPagos === antes) break;
    await gravarSync((s) => ({ ...s, cursorPagos, pagos: L.juntarPagos(s.pagos, lista) }));
    mudou = true;
    if (!r.mais) break;
  }
  if (mudou) ouvintes.aoMudar({ pagou: true });
}

async function publicar(pedir, vale) {
  for (const p of [...dados.produtos.values()]) {
    if (!p.temFoto) { hashes.delete(p.id); continue; }
    const f = await foto(p.id);
    if (!f || hashes.get(p.id)?.foto === f) continue;
    const bytes = bytesDe(f);
    if (bytes.length <= FOTO_MAX) hashes.set(p.id, { foto: f, bytes, hash: await resumoDe(bytes) });
    else hashes.delete(p.id);
  }
  if (!vale()) throw new Falha(-1);
  const vitrine = L.montarVitrine(dados.config.loja, conjunto(), new Map([...hashes].map(([id, x]) => [id, x.hash]))), corpo = JSON.stringify(vitrine);
  const marca = await resumoDe(corpo);
  if (marca === estadoSync().vitrine && estadoSync().noAr) return;
  const r = await pedir('/v1/minha/vitrine', { metodo: 'PUT', corpo });
  const faltam = new Set(Array.isArray(r.faltam) ? r.faltam : []);
  for (const { hash, bytes } of hashes.values()) {
    if (!faltam.delete(hash)) continue;
    try { await pedir('/v1/minha/fotos/' + hash, { metodo: 'PUT', bytes, espera: ESPERA_FOTO }); } catch (e) { if (!soDeste(e)) throw e; }
  }
  // so anota depois das fotos: se cair no meio, o proximo ciclo manda o resto
  await gravarSync((s) => ({ ...s, vitrine: marca, noAr: Object.fromEntries(vitrine.itens.filter((i) => i.t === 'p').map((i) => [i.id, i.preco])) }));
}

// ---------- links para mandar ----------
/** Link que abre a peca na loja, ou '' se agora ela nao pode ser pedida por la com este preco. */
export function linkDaPeca(id) {
  const loja = dados.config.loja, s = estadoSync(), p = dados.produtos.get(id);
  if (!loja?.aberta || s.recusada || !p || (loja.ocultos || []).includes(id) || s.noAr?.[id] == null || s.noAr[id] !== p.preco) return '';
  const { produtos, ...resto } = conjunto();
  return L.prateleira({ ...resto, produtos, kits: [] }).find((i) => i.x.id === id)?.motivo === null ? `${L.linkDaLoja(loja)}#item/p:${encodeURIComponent(id)}` : '';
}
/** Link de acompanhar, so depois que o servidor confirmou o pedido como ele esta aqui. */
export function linkDoPedido(p) {
  const loja = dados.config.loja, s = estadoSync();
  return loja && p?.loja && s.enviados[p.id] >= p.rev && !s.apagados?.[p.id] && !L.pedidoJaApagado(p) ? `${L.linkDaLoja(loja)}#pedido/${p.loja.id}` : '';
}

// ---------- quando rodar ----------
let rodando = null, denovo = false, relogio = null;
export function sincronizar() {
  clearTimeout(relogio);
  if (rodando) { denovo = true; return rodando; }
  rodando = (async () => {
    try { do { denovo = false; await ciclo(); } while (denovo && situacao.como === 'ok'); }
    catch (e) { console.error('loja:', e.message); }
    finally { rodando = null; }
  })();
  return rodando;
}
const agendar = (ms = 2000) => { if (!dados.config.loja) return; clearTimeout(relogio); relogio = setTimeout(sincronizar, ms); };

export function ligarSincronia(o) {
  ouvintes = o;
  // o que o proprio ciclo grava nao chama outro ciclo
  aoGravar((g) => { if (!g.config?.lojaSync) agendar(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
  addEventListener('online', () => sincronizar());
  addEventListener('offline', () => { if (dados.config.loja) dizer('semRede'); });
  setInterval(() => { if (!document.hidden) sincronizar(); }, 60000);
  sincronizar();
}

// ---------- ligar e desligar ----------
export async function conectar(codigo) {
  const ligacao = L.lerCodigo(codigo);
  if (!ligacao) throw new Error('Esse código não está certo. Copie o código inteiro, que começa com https.');
  let m;
  try { m = await chamar(ligacao, '/v1/minha'); } catch (e) {
    throw new Error(e.status === 401 ? 'A loja não aceitou esse código. Confira se copiou o código certo.'
      : e.status === 0 ? 'Não consegui falar com a loja. Veja se a internet está ligada.' : 'A loja não respondeu direito. Tente mais tarde.');
  }
  await rodando;
  const antiga = dados.config.lojaSync?.de === ligacao.url + '/' + ligacao.slug ? dados.config.lojaSync : null;
  const loja = {
    ...ligacao, nome: String(m.nome || 'Minha loja').slice(0, 60), vendedora: String(m.vendedora || '').slice(0, 40),
    whatsapp: String(m.whatsapp || '').replace(/\D/g, '').slice(0, 11), aberta: false,
    sobreRetirada: String(m.sobreRetirada || '').slice(0, 80), sobreEntrega: String(m.sobreEntrega || '').slice(0, 80), pagarOnline: false, podePagar: m.pagamento === true,
    ocultos: antiga?.ocultos || [],
  };
  // recomeca do zero: os pedidos repetidos sao reconhecidos pelo numero do servidor
  await gravar({ config: { loja, lojaSync: { ...VAZIO(), pagos: antiga?.pagos || {}, de: ligacao.url + '/' + ligacao.slug } } });
  situacao.como = null; situacao.quando = null;
  sincronizar();
}

/** Ve se o servidor aceita Pix e cartao (muda quando o Mercado Pago e configurado). */
export async function conferirLoja() {
  const loja = dados.config.loja;
  if (!loja || estadoSync().recusada) return false;
  try {
    const podePagar = (await chamar(loja, '/v1/minha')).pagamento === true, agora = dados.config.loja;
    if (!agora || agora.chave !== loja.chave || !!agora.podePagar === podePagar) return false;
    await gravar({ config: { loja: { ...agora, podePagar } } });
    return true;
  } catch { return false; }
}

/** Tenta fechar a loja no servidor. false = nao deu (sem internet ou chave recusada). */
export async function fecharNoServidor() {
  await rodando;
  const loja = dados.config.loja;
  if (!loja) return true;
  try {
    await chamar(loja, '/v1/minha/vitrine', { metodo: 'PUT', corpo: JSON.stringify(L.montarVitrine({ ...loja, aberta: false }, conjunto())) });
    return true;
  } catch { return false; }
}
export async function desligar() {
  const s = estadoSync(), loja = dados.config.loja;
  // guarda os pagamentos ja vistos e as pecas escondidas, para se ela ligar de novo
  await gravar({ config: { loja: null, lojaSync: { ...VAZIO(), pagos: s.pagos, de: s.de, ocultos: loja?.ocultos || [] } } });
  situacao.como = null; situacao.quando = null;
}
