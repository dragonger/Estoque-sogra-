import { pedidosValidos } from './pedidos.js';
import { marcasDoBackup } from './marcas.js';

// Guarda tudo dentro do celular (IndexedDB). Produtos, clientes, kits, pedidos e movimentacoes ficam tambem na memoria.
let bd;
export const dados = { produtos: new Map(), clientes: new Map(), kits: new Map(), pedidos: new Map(), operacoes: [], config: {} };

const pedir = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const LOJAS = ['produtos', 'clientes', 'operacoes', 'fotos', 'config', 'kits', 'pedidos', 'pendentes'];
const COM_K = ['fotos', 'config', 'pendentes'];
// O que o backup online guarda (copia.js). Nunca as chaves da loja e do proprio backup.
export const NA_COPIA = ['produtos', 'clientes', 'operacoes', 'kits', 'pedidos', 'fotos'], CONFIGS_NA_COPIA = ['tipos', 'marcas', 'tiposSeparados'];

// Cada mudanca ganha uma marca nova: quem enviou a anterior nao tira esta da fila.
let vez = 0;
const pendente = (tipo, id) => ({ k: `${tipo}/${id}`, tipo, id, marca: `${Date.now()}-${++vez}-${Math.random()}` });

/** fazer(loja) nao pode esperar nada de fora: a transacao fecharia. */
export function transacao(fazer) {
  return new Promise((ok, erro) => {
    const t = bd.transaction(LOJAS, 'readwrite', { durability: 'strict' });
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => erro(t.error || new Error('Não consegui gravar no celular.'));
    try { fazer((loja) => t.objectStore(loja)); } catch (e) { t.abort(); erro(e); }
  });
}

export async function abrir() {
  const r = indexedDB.open('meu-estoque', 4);
  // cria so o que falta: quem ja usa o app nao perde nada
  r.onupgradeneeded = () => {
    for (const l of LOJAS)
      if (!r.result.objectStoreNames.contains(l)) r.result.createObjectStore(l, { keyPath: COM_K.includes(l) ? 'k' : 'id' });
  };
  bd = await pedir(r);
  navigator.storage?.persist?.().catch(() => {});
  await carregar();
}

async function carregar() {
  const t = bd.transaction(LOJAS);
  const [p, c, o, f, k, e] = await Promise.all(['produtos', 'clientes', 'operacoes', 'config', 'kits', 'pedidos'].map((l) => pedir(t.objectStore(l).getAll())));
  dados.produtos = new Map(p.map((x) => [x.id, x]));
  dados.clientes = new Map(c.map((x) => [x.id, x]));
  dados.kits = new Map(k.map((x) => [x.id, x]));
  dados.pedidos = new Map(e.map((x) => [x.id, x]));
  dados.operacoes = o.sort((a, b) => b.data.localeCompare(a.data));
  dados.config = Object.fromEntries(f.map((x) => [x.k, x.v]));
}

// epoca muda a cada recuperacao de backup: quem estava no meio de um envio desiste
export let epoca = 0;
export let restaurando = false;
const ouvintes = [];
/** Avisa depois de gravado. */
export const aoGravar = (f) => ouvintes.push(f);

/** Grava tudo de uma vez: ou entra tudo, ou nao entra nada. A memoria so muda depois de gravado. */
export async function gravar(g) {
  const { produtos = [], clientes = [], operacoes = [], fotos = {}, config = {}, apagarProdutos = [], apagarClientes = [], kits = [], apagarKits = [], pedidos = [] } = g;
  await transacao((loja) => {
    // junto com a mudanca, ou nenhuma das duas: se o app fechar agora, o backup online ainda sabe o que falta
    if (dados.config.backup) {
      const falta = (tipo, ids) => ids.forEach((id) => loja('pendentes').put(pendente(tipo, id)));
      for (const [tipo, l] of Object.entries({ produtos, clientes, operacoes, kits, pedidos })) falta(tipo, l.map((x) => x.id));
      falta('produtos', apagarProdutos); falta('clientes', apagarClientes); falta('kits', apagarKits);
      falta('fotos', [...Object.keys(fotos), ...apagarProdutos]);
      falta('config', Object.keys(config).filter((k) => CONFIGS_NA_COPIA.includes(k)));
    }
    produtos.forEach((x) => loja('produtos').put(x));
    clientes.forEach((x) => loja('clientes').put(x));
    operacoes.forEach((x) => loja('operacoes').put(x));
    for (const [k, v] of Object.entries(fotos)) v ? loja('fotos').put({ k, v }) : loja('fotos').delete(k);
    for (const [k, v] of Object.entries(config)) loja('config').put({ k, v });
    apagarProdutos.forEach((id) => { loja('produtos').delete(id); loja('fotos').delete(id); });
    apagarClientes.forEach((id) => loja('clientes').delete(id));
    kits.forEach((x) => loja('kits').put(x));
    apagarKits.forEach((id) => loja('kits').delete(id));
    pedidos.forEach((x) => loja('pedidos').put(x));
  });
  produtos.forEach((x) => dados.produtos.set(x.id, x));
  clientes.forEach((x) => dados.clientes.set(x.id, x));
  apagarProdutos.forEach((id) => dados.produtos.delete(id));
  apagarClientes.forEach((id) => dados.clientes.delete(id));
  kits.forEach((x) => dados.kits.set(x.id, x));
  apagarKits.forEach((id) => dados.kits.delete(id));
  pedidos.forEach((x) => dados.pedidos.set(x.id, x));
  for (const o of operacoes) {
    const i = dados.operacoes.findIndex((x) => x.id === o.id);
    if (i >= 0) dados.operacoes[i] = o; else dados.operacoes.unshift(o);
  }
  dados.operacoes.sort((a, b) => b.data.localeCompare(a.data));
  Object.assign(dados.config, config);
  ouvintes.forEach((f) => f(g));
}

export const foto = async (id) => (await pedir(bd.transaction('fotos').objectStore('fotos').get(id)))?.v || null;

// ---------- para o backup online ----------
/** O que falta enviar. */
export const pendentes = () => pedir(bd.transaction('pendentes').objectStore('pendentes').getAll());
/** Escolhe entre os pendentes e le o valor de cada um, tudo no mesmo instante. valor undefined = nao existe mais aqui. */
export async function lerPendentes(escolher) {
  const t = bd.transaction(LOJAS);
  const todos = await pedir(t.objectStore('pendentes').getAll()), quais = escolher(todos);
  const valores = await Promise.all(quais.map((x) => pedir(t.objectStore(x.tipo).get(x.id))));
  return quais.map((x, i) => ({ ...x, valor: COM_K.includes(x.tipo) ? valores[i]?.v : valores[i] }));
}
export const lerTudo = (l) => pedir(bd.transaction(l).objectStore(l).getAll());
export const chavesDe = (l) => pedir(bd.transaction(l).objectStore(l).getAllKeys());
/** Tira da fila o que foi enviado, menos o que mudou enquanto enviava. */
export const tirarPendentes = (enviados) => transacao((loja) => {
  for (const x of enviados) { const r = loja('pendentes').get(x.k); r.onsuccess = () => { if (r.result?.marca === x.marca) loja('pendentes').delete(x.k); }; }
});
/** Poe na fila e, junto, grava como ficou o backup. */
export async function porPendentes(lista, backup) {
  await transacao((loja) => { lista.forEach(([tipo, id]) => loja('pendentes').put(pendente(tipo, id))); loja('config').put({ k: 'backup', v: backup }); });
  dados.config.backup = backup;
}
/** Desliga: para de marcar e esquece a fila. antes: como este celular estava, se ela ligar de novo. */
export async function semCopia(antes) {
  await transacao((loja) => { loja('pendentes').clear(); loja('config').put({ k: 'backup', v: null }); loja('config').put({ k: 'backupAntes', v: antes }); });
  Object.assign(dados.config, { backup: null, backupAntes: antes });
}

export async function exportar() {
  const fotos = await pedir(bd.transaction('fotos').objectStore('fotos').getAll());
  return {
    formato: 'meu-estoque', versao: 1, data: new Date().toISOString(),
    produtos: [...dados.produtos.values()], clientes: [...dados.clientes.values()], operacoes: dados.operacoes,
    kits: [...dados.kits.values()], pedidos: [...dados.pedidos.values()], tipos: dados.config.tipos || [], marcas: dados.config.marcas || [], tiposSeparados: dados.config.tiposSeparados || [],
    fotos: Object.fromEntries(fotos.map((f) => [f.k, f.v])),
  };
}

// o Pix marcado, desfeito ou devolvido neste celular vale mais que o do backup: senao mandaria devolver duas vezes
function comPixDaqui(lista) {
  const meus = [...dados.pedidos.values()].filter((p) => p.pixRecebido !== undefined);
  const porId = new Map(meus.map((p) => [p.id, p])), porLoja = new Map(meus.filter((p) => p.loja).map((p) => [p.loja.id, p]));
  return lista.map((x) => {
    const meu = porId.get(x.id) || (x.loja && porLoja.get(x.loja.id));
    if (!meu || JSON.stringify(meu.pixRecebido) === JSON.stringify(x.pixRecebido)) return x;
    return { ...x, pixRecebido: meu.pixRecebido, rev: Math.max(x.rev, meu.rev) }; // rev alta: vai de novo para a loja
  });
}

/** Troca tudo pelo que esta em b. backup: como fica o backup online, quando b veio dele. antes: para poder desfazer. */
export async function restaurar(b, { backup, antes } = {}) {
  // backup antigo nao tem pedidos
  if (b.pedidos != null && !pedidosValidos(b.pedidos)) throw new Error('O arquivo de backup está danificado.');
  const pedidosDoBackup = comPixDaqui(b.pedidos || []);
  epoca++;
  restaurando = true;
  try {
    const s = dados.config.lojaSync;
    await transacao((loja) => {
      // o que ja foi trocado com a loja online recomeca: pedidos que nao estavam no backup voltam do servidor
      // o que ja foi pago nao se esquece, mesmo com a loja desligada
      if (s) loja('config').put({ k: 'lojaSync', v: { cursor: 0, enviados: {}, vitrine: '', cursorPagos: 0, pagos: s.pagos || {}, de: s.de, ocultos: s.ocultos } });
      // tudo mudou de uma vez: antes de enviar, o backup online compara com o que esta la.
      // Le daqui de dentro: o numero pode ter subido agora mesmo
      if (backup) loja('config').put({ k: 'backup', v: backup });
      else { const r = loja('config').get('backup'); r.onsuccess = () => { if (r.result?.v) loja('config').put({ k: 'backup', v: { ...r.result.v, comparar: true, podeApagar: false, parado: r.result.v.parado === 'apagar' ? null : r.result.v.parado } }); }; }
      if (antes) loja('config').put({ k: 'antes', v: antes });
      for (const l of [...NA_COPIA, 'pendentes']) loja(l).clear();
      for (const l of ['produtos', 'clientes', 'operacoes']) b[l].forEach((x) => loja(l).put(x));
      (b.kits || []).forEach((x) => loja('kits').put(x));
      if (b.tipos) loja('config').put({ k: 'tipos', v: b.tipos });
      if (b.marcas) loja('config').put({ k: 'marcas', v: marcasDoBackup(b.marcas) });
      if (Array.isArray(b.tiposSeparados)) loja('config').put({ k: 'tiposSeparados', v: b.tiposSeparados.filter((x) => typeof x === 'string') });
      pedidosDoBackup.forEach((x) => loja('pedidos').put(x));
      for (const [k, v] of Object.entries(b.fotos || {})) if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) loja('fotos').put({ k, v });
    });
    await carregar();
  } finally { restaurando = false; }
  ouvintes.forEach((f) => f({}));
}
