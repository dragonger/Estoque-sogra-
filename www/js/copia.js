// Backup online: manda para o servidor o que mudou e traz tudo de volta num celular novo. Contrato em servidor-backup/CONTRATO.md.
// O celular e a fonte da verdade. A fila do que falta enviar e gravada junto com cada mudanca (banco.js); aqui so se envia.
import { dados, gravar, exportar, restaurar, epoca, restaurando, aoGravar, pendentes, lerPendentes, lerTudo, chavesDe, foto, tirarPendentes, porPendentes, semCopia, NA_COPIA, CONFIGS_NA_COPIA } from './banco.js';
import { validarBackup } from './nucleo.js';
import { lerCodigo } from './loja.js';

const ESPERA = 60000, ESPERA_FOTO = 180000, CONFERE = 15 * 60000;
// limites do servidor, com folga
export const MAX_LOTE = 140000, MAX_REGISTRO = 400000, MAX_MUDANCAS = 100, FOTOS_POR_LOTE = 10, MAX_FOTO = 900000;
// apagar mais do que isto de uma vez, so com ela confirmando
export const MUITOS = 10;

// config.backup: { url, slug, chave, nome, aparelho, numero, desde, quando, conferido, tentados, comparar, podeApagar, fotos, ruins, parado, outro, apagar }
//   tentados: SHA-256 dos envios que sairam daqui desde o ultimo confirmado; conferido: a ultima vez que o servidor respondeu que esta tudo la
//   parado: null, 'chave' (codigo recusado), 'aparelho' (outro celular assumiu), 'antigo' (este tem dados velhos) ou 'apagar' (espera ela confirmar)
//   aberto: o ultimo envio foi parcial, entao o que esta la ainda nao virou um dia para recuperar
//   fotos: ha imagem para enviar ou conferir. ruins: { k: marca } do que o servidor nao aceita
export const copia = () => dados.config.backup || null;

/** como: null (ainda nao conferiu), 'espera' (ha mudanca para enviar), 'enviando', 'ok', 'semRede' ou 'erro'. */
export const situacao = { como: null, falta: 0 };
let aoEstado = () => {};
function dizer(como, falta = situacao.falta) { situacao.como = como; situacao.falta = falta; aoEstado(); }

class Falha extends Error { constructor(status, corpo = {}) { super(`backup ${status} ${corpo.erro || ''}`); this.status = status; this.corpo = corpo; } } // 0 = sem rede, -1 = nao vale mais

const noAr = new Set(); // para poder parar no meio
async function chamar(l, caminho, { metodo = 'GET', corpo, bytes, imagem, espera = ESPERA } = {}) {
  const parar = new AbortController();
  let demorou = false;
  const t = setTimeout(() => { demorou = true; parar.abort(); }, espera);
  noAr.add(parar);
  try {
    const r = await fetch(l.url + '/v1/backup' + caminho, {
      method: metodo, signal: parar.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { authorization: `Bearer ${l.slug}.${l.chave}`, ...(corpo ? { 'content-type': 'application/json' } : bytes ? { 'content-type': 'application/octet-stream' } : {}) },
      body: corpo ?? bytes,
    });
    if (!r.ok) throw new Falha(r.status, await r.json().catch(() => ({})) || {});
    return imagem ? new Uint8Array(await r.arrayBuffer()) : await r.json();
  } catch (e) {
    throw e instanceof Falha ? e : new Falha(0, demorou ? { erro: 'tempo' } : {});
  } finally { clearTimeout(t); noAr.delete(parar); }
}

// ---------- registros ----------
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (v) => hex(await crypto.subtle.digest('SHA-256', typeof v === 'string' ? new TextEncoder().encode(v) : v));
const sorteio = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const tamanho = (t) => new TextEncoder().encode(t).length;
function tipoFoto(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  return String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' ? 'image/webp' : null;
}
/** A imagem pronta para enviar, ou null se o servidor nao aceitaria. */
async function imagemDe(dataUrl) {
  let bytes;
  try { bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0)); } catch { return null; }
  return bytes.length <= MAX_FOTO && tipoFoto(bytes) ? { bytes, hash: await sha(bytes) } : null;
}
/** O que vai em dados: null = nao existe aqui. */
async function dadosDe(tipo, valor) {
  if (valor == null) return null;
  if (tipo !== 'fotos') return valor;
  const i = await imagemDe(valor);
  return i && { hash: i.hash };
}

/**
 * Quantas mudancas cabem no proximo envio. textos: o JSON de cada uma, na ordem.
 * Uma grande vai sozinha; a que passa do limite do servidor volta em grandes.
 */
export function montarLote(textos, limite = MAX_LOTE) {
  const vao = [], grandes = [];
  let soma = 0;
  for (let i = 0; i < textos.length && vao.length < MAX_MUDANCAS; i++) {
    const n = tamanho(textos[i]) + 1;
    if (n > MAX_REGISTRO) { grandes.push(i); continue; }
    if (vao.length && soma + n > limite) break;
    vao.push(i); soma += n;
  }
  return { vao, grandes };
}

// ---------- um ciclo: comparar se preciso, enviar os pendentes, enviar as imagens ----------
let pausado = 0, conferiu = 0, limite = MAX_LOTE;
// o servidor aceitou por ultimo um envio que saiu daqui? Se nao, os dados daqui sao mais velhos do que os de la
const daqui = (s, b) => s.aparelho === b.aparelho && (s.resumo == null || (b.tentados || []).includes(s.resumo));
async function ciclo(pediu) {
  const b0 = copia();
  if (!b0 || b0.parado || pausado || restaurando) return;
  const vez = epoca, mesma = (b) => b && b.aparelho === b0.aparelho && b.chave === b0.chave && b.slug === b0.slug && b.url === b0.url;
  const vale = () => vez === epoca && !restaurando && !pausado && mesma(copia());
  const conferir = () => { if (!vale()) throw new Falha(-1); };
  const pedir = async (caminho, o) => { try { return await chamar(b0, caminho, o); } finally { conferir(); } };
  const mudar = async (p) => { conferir(); await gravar({ config: { backup: { ...copia(), ...p } } }); conferir(); };
  // o numero e o resumo sao gravados no celular antes de sair: se a resposta se perder, ele reconhece o proprio envio
  const enviar = async (mudancas, completo, guardar = false) => {
    const numero = copia().numero + 1, corpo = `{"aparelho":"${b0.aparelho}","numero":${numero},"completo":${completo},"guardar":${guardar},"mudancas":[${mudancas.join(',')}]}`, resumo = await sha(corpo);
    await mudar({ numero, fotos: true, aberto: true, tentados: [...(copia().tentados || []), resumo] });
    const r = await pedir('/envio', { metodo: 'PUT', corpo });
    await mudar({ tentados: [resumo], ...(completo ? { aberto: false } : {}) });
    return r;
  };
  try {
    const fila = await pendentes();
    conferir();
    const novos = fila.filter((x) => copia().ruins?.[x.k] !== x.marca);
    const b = copia(), trabalho = b.comparar || b.fotos || novos.length || (b.aberto && !fila.length);
    if (navigator.onLine === false) return dizer('semRede', fila.length);
    if (!trabalho && !pediu && Date.now() - conferiu < CONFERE) return dizer('ok', fila.length);
    if (trabalho) dizer('enviando', fila.length);
    // antes de qualquer envio, e ao abrir o aplicativo
    const s = await pedir('');
    if (s.aparelho !== b.aparelho) throw new Falha(409, { erro: 'aparelho', aparelho: s.aparelho, aparelhoNome: s.aparelhoNome });
    if (!daqui(s, b)) throw new Falha(409, { erro: 'numero' });
    if (!trabalho && s.faltam?.length) await mudar({ fotos: true });
    if (copia().comparar) await comparar({ pedir, enviar, mudar, conferir });
    const faltam = await enviarPendentes({ enviar, mudar, conferir });
    if (copia().fotos) await enviarImagens({ pedir, mudar, conferir }, faltam);
    const resto = await pendentes(), agora = new Date().toISOString();
    conferir();
    const emDia = !resto.some((x) => copia().ruins?.[x.k] !== x.marca);
    await mudar({ ...(resto.length ? {} : { conferido: agora, ...(trabalho ? { quando: agora } : {}) }), ...(emDia && !resto.length ? { ruins: {} } : {}) });
    reparou = false; conferiu = Date.now(); falhas = 0;
    limite = Math.min(MAX_LOTE, limite * 2);
    dizer(emDia ? 'ok' : 'espera', resto.length);
  } catch (e) {
    if (!vale()) return dizer(null);
    const { status, corpo = {} } = e;
    const parado = status === 401 ? { parado: 'chave' }
      : status === 409 && corpo.erro === 'aparelho' ? { parado: 'aparelho', outro: String(corpo.aparelhoNome || '').slice(0, 60), proprio: !!corpo.aparelho && corpo.aparelho === dados.config.backupAssumindo?.aparelho }
        : status === 409 && corpo.erro === 'numero' ? { parado: 'antigo' } : e.apagar ? { parado: 'apagar', apagar: e.apagar } : null;
    if (parado) await mudar(parado).catch(() => {});
    else if (!(e instanceof Falha)) console.error('backup:', e.message);
    falhas++;
    // internet lenta: da proxima vez, um pedaco menor
    if (corpo.erro === 'tempo') limite = Math.max(8000, Math.floor(limite / 2));
    dizer(status === 0 && corpo.erro !== 'tempo' ? 'semRede' : 'erro');
  }
}

async function enviarPendentes({ enviar, mudar, conferir }) {
  let faltam = null;
  for (;;) {
    const ruins = { ...copia().ruins };
    let total = 0, comRuim = false, sobrou = false;
    const lidos = await lerPendentes((todos) => {
      total = todos.length;
      // um registro recusado so volta a ser tentado quando ela mexer nele
      const bons = todos.filter((x) => ruins[x.k] !== x.marca);
      comRuim = bons.length < todos.length;
      let fotos = 0;
      const quais = bons.filter((x) => x.tipo !== 'fotos' || ++fotos <= FOTOS_POR_LOTE).slice(0, MAX_MUDANCAS);
      sobrou = quais.length < bons.length;
      return quais;
    });
    conferir();
    // o que ja foi resolvido nao fica na lista
    if (Object.keys(ruins).length && !comRuim) await mudar({ ruins: {} });
    if (!lidos.length) {
      // o que faltava ja foi em partes, ou a comparacao nao achou diferenca: falta so fechar o dia
      if (!copia().aberto || comRuim) return faltam;
      const r = await enviar([], true);
      return Array.isArray(r.faltam) ? r.faltam : [];
    }
    dizer('enviando', total);
    const textos = [];
    for (const x of lidos) textos.push(JSON.stringify({ tipo: x.tipo, id: x.id, dados: await dadosDe(x.tipo, x.valor) }));
    conferir();
    const { vao, grandes } = montarLote(textos, limite);
    for (const i of grandes) ruins[lidos[i].k] = lidos[i].marca;
    if (grandes.length) { await mudar({ ruins }); if (!vao.length) continue; }
    // so vira ponto de recuperacao o envio que leva tudo o que faltava, lido no mesmo instante
    const completo = !sobrou && !comRuim && !grandes.length && vao.length === lidos.length;
    try {
      const r = await enviar(vao.map((i) => textos[i]), completo);
      faltam = Array.isArray(r.faltam) ? r.faltam : [];
      if (!faltam.length) await mudar({ fotos: false });
    } catch (e) {
      const ruim = e.status === 400 && lidos.find((x) => x.tipo === e.corpo.tipo && x.id === e.corpo.id);
      // apagar um registro que o servidor nunca aceitaria: ele nao esta la
      if (ruim && ruim.valor == null) { await tirarPendentes([ruim]); conferir(); continue; }
      if (ruim) { await mudar({ ruins: { ...copia().ruins, [ruim.k]: ruim.marca } }); continue; }
      if (e.status === 413 && vao.length > 1) { limite = Math.floor(limite / 2); continue; }
      if (e.status === 413) { await mudar({ ruins: { ...copia().ruins, [lidos[vao[0]].k]: lidos[vao[0]].marca } }); continue; }
      throw e;
    }
    await tirarPendentes(vao.map((i) => lidos[i]));
    conferir();
  }
}

/** Manda as imagens que o servidor ainda nao tem, ate ele nao pedir mais nenhuma. */
async function enviarImagens({ pedir, mudar, conferir }, faltam) {
  for (faltam ??= (await pedir('')).faltam; ; faltam = (await pedir('')).faltam) {
    const quero = new Set(Array.isArray(faltam) ? faltam : []);
    if (!quero.size) return mudar({ fotos: false });
    let foram = 0;
    for (const id of await chavesDe('fotos')) {
      if (!quero.size) break;
      const f = await foto(id), i = f && await imagemDe(f);
      conferir();
      if (!i || !quero.has(i.hash)) continue;
      await pedir('/imagens/' + i.hash, { metodo: 'PUT', bytes: i.bytes, espera: ESPERA_FOTO });
      quero.delete(i.hash); foram++;
    }
    // o servidor espera uma imagem que nao existe mais aqui: a comparacao acerta o registro no proximo ciclo
    if (!foram) { await mudar({ comparar: true }); if (!reparou) reparou = denovo = true; throw new Falha(-2); }
  }
}

/** Compara tudo com o servidor e poe na fila so a diferenca. Depois de ligar, de assumir e de recuperar um backup. */
async function comparar({ pedir, enviar, mudar, conferir }) {
  // um envio antigo ainda preso na rede nao pode chegar depois da leitura: este numero o deixa para tras
  // guardar: o que valia ate aqui continua na lista de dias, mesmo que hoje ainda venha outro envio completo
  await enviar([], false, true);
  const la = await resumosDe(pedir), dif = [];
  const ver = async (tipo, id, valor) => {
    const k = `${tipo}/${id}`, d = await dadosDe(tipo, valor), tem = la.get(k);
    la.delete(k);
    if (d === null ? tem !== undefined : tem !== await sha(JSON.stringify(d))) dif.push([tipo, id]);
  };
  for (const l of NA_COPIA) if (l !== 'fotos') for (const x of await lerTudo(l)) await ver(l, x.id, x);
  for (const id of await chavesDe('fotos')) { await ver('fotos', id, await foto(id)); conferir(); }
  for (const k of CONFIGS_NA_COPIA) if (dados.config[k] != null) await ver('config', k, dados.config[k]);
  // sobrou: so existe la
  const some = [...la.keys()].map((k) => [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]), n = some.filter(([t]) => t !== 'fotos').length;
  if (n > MUITOS && !copia().podeApagar) throw Object.assign(new Falha(-2), { apagar: n });
  conferir();
  await porPendentes([...dif, ...some], { ...copia(), comparar: false, podeApagar: false, ruins: {} });
  conferir();
}
async function resumosDe(pedir) {
  const la = new Map();
  let depois = '';
  do {
    const r = await pedir('/resumos?depois=' + encodeURIComponent(depois));
    for (const x of r.registros) la.set(`${x.tipo}/${x.id}`, x.hash);
    depois = r.depois;
  } while (depois);
  return la;
}

// ---------- quando rodar ----------
let rodando = null, denovo = false, relogio = null, reparou = false, falhas = 0, ultima = 0;
/** pediu: ela tocou em Enviar agora; confere com o servidor mesmo sem nada para enviar. */
export function enviarAgora(pediu = false) {
  clearTimeout(relogio);
  if (rodando) { denovo = true; return rodando; }
  rodando = (async () => {
    ultima = Date.now();
    try { do { denovo = false; await ciclo(pediu); } while (denovo && situacao.como !== 'semRede' && copia() && !copia().parado && !pausado); }
    catch (e) { console.error('backup:', e.message); }
    finally { rodando = null; }
  })();
  return rodando;
}
export function ligarCopia(mudou) {
  aoEstado = mudou;
  // o que o proprio ciclo grava nao chama outro ciclo
  aoGravar((g) => {
    const config = Object.keys(g.config || {});
    // so lembretes e ajustes que o backup nao leva
    if (!copia() || (Object.keys(g).length && Object.keys(g).every((k) => k === 'config') && !config.some((k) => CONFIGS_NA_COPIA.includes(k)))) return;
    if (!copia().parado && situacao.como !== 'enviando' && situacao.como !== 'semRede') dizer('espera');
    clearTimeout(relogio); relogio = setTimeout(enviarAgora, 3000);
  });
  // ao sair do aplicativo tambem: pode ser a ultima chance de hoje
  document.addEventListener('visibilitychange', () => enviarAgora());
  addEventListener('online', () => enviarAgora());
  addEventListener('offline', () => { if (copia()) dizer('semRede'); });
  // a cada minuto; se vem falhando, cada vez mais espacado, ate 15 minutos
  setInterval(() => { if (!document.hidden && Date.now() - ultima >= Math.min(15, 2 ** Math.min(falhas, 5) / 2) * 60000 - 5000) enviarAgora(); }, 60000);
  enviarAgora();
}
/** Para o envio enquanto f troca o que esta ligado. */
async function parado(f) {
  pausado++;
  noAr.forEach((c) => c.abort());
  try { await rodando; return await f(); } finally { pausado--; conferiu = 0; enviarAgora(); }
}

// ---------- ligar ----------
const REDE = 'Não consegui falar com o backup. Veja se a internet está ligada.';
const recado = (e) => (e.status === 401 ? 'O backup não aceitou esse código. Confira se copiou o código certo.' : e.status === 0 ? REDE : 'O backup não respondeu direito. Tente mais tarde.');
const comRecado = async (f) => { try { return await f(); } catch (e) { throw e instanceof Falha ? new Error(recado(e)) : e; } };

const LISTAS = ['produtos', 'clientes', 'operacoes', 'kits', 'pedidos'];
const temAqui = () => dados.operacoes.length > 0 || ['produtos', 'clientes', 'kits', 'pedidos'].some((l) => dados[l].size > 0);
/** O que fazer ao ligar. 'comecar', 'recuperar' (so ha dados la), 'escolher' (ha nos dois) ou 'esperar' (o outro celular nao terminou de enviar). */
export function decidir({ s, aqui, antes }) {
  // o proprio celular, sem nada mais novo la: e so continuar
  if (antes && aqui && daqui(s, antes)) return 'continuar';
  if (!s.seq) return 'comecar';
  if (aqui) return 'escolher';
  return s.pontos.length ? 'recuperar' : 'esperar';
}
/** Olha o que ha no servidor, sem mudar nada. codigo vazio: o que ja esta ligado. */
export async function olhar(codigo) {
  const l = codigo ? lerCodigo(codigo) : copia();
  if (!l) throw new Error('Esse código não está certo. Copie o código inteiro, que começa com https.');
  const { url, slug, chave } = l, ligacao = { url, slug, chave };
  const s = await comRecado(() => chamar(ligacao, ''));
  if (!Array.isArray(s.pontos) || !Number.isSafeInteger(s.seq)) throw new Error('O backup não respondeu direito. Tente mais tarde.');
  const a = copia() || dados.config.backupAntes, antes = a && a.url === url && a.slug === slug ? a : null;
  const meu = !!s.aparelho && [antes?.aparelho, dados.config.backupAssumindo?.aparelho].includes(s.aparelho);
  return { ligacao, s, aqui: temAqui(), antes, meu, caso: decidir({ s, aqui: temAqui(), antes }) };
}
function nomeDoAparelho() {
  const m = /Android [^;)]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(navigator.userAgent);
  return m && m[1].length > 1 ? m[1].trim().slice(0, 60) : 'Celular';
}
const novaCopia = (v, aparelho, numero, extra) => ({ ...v.ligacao, nome: String(v.s.nome || '').slice(0, 60), aparelho, numero, tentados: [], desde: new Date().toISOString(), quando: null, conferido: null, comparar: true, podeApagar: false, fotos: true, ruins: {}, parado: null, ...extra });
// guarda antes quem vai assumir: se a resposta se perder, o "outro celular" e este mesmo
const assumir = async (v, aparelho) => { await gravar({ config: { backupAssumindo: { aparelho } } }); return chamar(v.ligacao, '/aparelho', { metodo: 'PUT', corpo: JSON.stringify({ aparelho, nome: nomeDoAparelho(), de: v.s.aparelho, seq: v.s.seq }) }); };

/** Quantos registros so existem no servidor e deixariam de aparecer no backup. */
export const quantosSomem = (v) => comRecado(async () => {
  const la = await resumosDe((c) => chamar(v.ligacao, c));
  for (const l of LISTAS) for (const id of await chavesDe(l)) la.delete(`${l}/${id}`);
  return [...la.keys()].filter((k) => LISTAS.includes(k.slice(0, k.indexOf('/')))).length;
});

/** Este celular passa a enviar o que tem. podeApagar: ela ja viu quantos registros somem do backup. */
export const usarEste = (v, podeApagar = false) => parado(() => comRecado(async () => {
  if (v.caso === 'continuar') return gravar({ config: { backup: novaCopia(v, v.antes.aparelho, v.antes.numero, { podeApagar, tentados: v.antes.tentados || [] }) } });
  const aparelho = sorteio();
  let r;
  try { r = await assumir(v, aparelho); } catch (e) {
    if (e.status === 409) throw new Error('O outro celular acabou de enviar algo. Confira e escolha de novo.');
    throw e;
  }
  await gravar({ config: { backup: novaCopia(v, aparelho, r.numero, { podeApagar }) } });
}));
export const enviarAssimMesmo = () => parado(() => gravar({ config: { backup: { ...copia(), parado: null, podeApagar: true } } }));
export const desligar = () => parado(async () => {
  const { url, slug, aparelho, numero, tentados } = copia();
  await semCopia({ url, slug, aparelho, numero, tentados });
  dizer(null, 0);
});

// ---------- recuperar ----------
const paraDataUrl = (bytes, tipo) => new Promise((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => erro(l.error); l.readAsDataURL(new Blob([bytes], { type: tipo })); });

/** Baixa um ponto e devolve no formato do backup em arquivo. Nao muda nada aqui. */
async function baixar(l, seq, { andou, vale }) {
  const pedir = async (c, o) => { const r = await chamar(l, c, o); vale(); return r; };
  const b = { formato: 'meu-estoque', versao: 1, produtos: [], clientes: [], operacoes: [], kits: [], pedidos: [], tipos: [], marcas: [], tiposSeparados: [], fotos: {} }, hashes = [];
  let depois = '', n = 0;
  do {
    const r = await pedir(`/pontos/${seq}?depois=${encodeURIComponent(depois)}`);
    for (const x of r.registros) {
      if (x.tipo === 'fotos') hashes.push([x.id, x.dados.hash]);
      else if (x.tipo === 'config') { if (CONFIGS_NA_COPIA.includes(x.id)) b[x.id] = x.dados; }
      else if (LISTAS.includes(x.tipo)) b[x.tipo].push(x.dados);
    }
    depois = r.depois; n += r.registros.length;
    andou(`Baixando os dados: ${n}`);
  } while (depois);
  validarBackup(b);
  // quatro de cada vez. Imagem que nao esta mais la: o produto volta sem foto
  let feitas = 0;
  const fila = [...hashes];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let x; (x = fila.pop());) {
      try {
        const bytes = await pedir('/imagens/' + x[1], { imagem: true, espera: ESPERA_FOTO });
        if (tipoFoto(bytes) && await sha(bytes) === x[1]) b.fotos[x[0]] = await paraDataUrl(bytes, tipoFoto(bytes));
      } catch (e) { if (e.status !== 404) { fila.length = 0; throw e; } }
      andou(`Baixando as fotos: ${++feitas} de ${hashes.length}`);
    }
  }));
  let semFoto = 0;
  for (const p of b.produtos) if (p.temFoto && !b.fotos[p.id]) { p.temFoto = false; semFoto++; }
  return { b, semFoto };
}

/**
 * Troca o que esta neste celular pelo que estava no servidor, e este passa a enviar.
 * So mexe aqui depois de baixar tudo e de o servidor aceitar a troca: se algo falhar antes, nada mudou.
 * Devolve { semFoto } (quantas fotos nao estavam la), ou null se ela desistiu.
 * sinal: AbortSignal para desistir enquanto baixa. seq null = o mais novo.
 */
export const recuperar = (v, seq, { andou = () => {}, sinal } = {}) => parado(() => comRecado(async () => {
  const vale = () => { if (sinal?.aborted) throw new Falha(-3); };
  const desistir = () => noAr.forEach((c) => c.abort());
  sinal?.addEventListener('abort', desistir);
  try {
    for (let vez = 0; ; vez++) {
      vale();
      const s = await chamar(v.ligacao, '');
      vale();
      const ponto = seq == null ? s.pontos[0] || s.parcial : s.pontos.find((p) => p.seq === seq);
      if (!ponto) throw new Error('Esse dia não está mais no backup. Escolha outro.');
      const { b, semFoto } = await baixar(v.ligacao, ponto.seq, { andou, vale });
      const antes = temAqui() ? await exportar() : null, aparelho = sorteio();
      vale();
      andou('Guardando neste celular', true);
      let r;
      try { r = await assumir({ ...v, s }, aparelho); } catch (e) {
        // o outro celular enviou algo enquanto este baixava: baixa de novo, para nao perder uma venda
        if (e.status === 409 && vez < 3) continue;
        if (e.status === 409) throw new Error('O outro celular está enviando agora. Espere um pouco e tente de novo.');
        throw e;
      }
      await restaurar(b, { antes, backup: novaCopia({ ...v, s }, aparelho, r.numero, { podeApagar: true }) });
      return { semFoto };
    }
  } catch (e) {
    if (sinal?.aborted) return null;
    throw e;
  } finally { sinal?.removeEventListener('abort', desistir); }
}));
