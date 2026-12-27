import { pedidosValidos } from './pedidos.js';
import { marcasDoBackup } from './marcas.js';

// Guarda tudo dentro do celular (IndexedDB). Produtos, clientes, kits, pedidos e movimentacoes ficam tambem na memoria.
let bd;
export const dados = { produtos: new Map(), clientes: new Map(), kits: new Map(), pedidos: new Map(), operacoes: [], config: {} };

const pedir = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const LOJAS = ['produtos', 'clientes', 'operacoes', 'fotos', 'config', 'kits', 'pedidos'];

function transacao(fazer) {
  return new Promise((ok, erro) => {
    const t = bd.transaction(LOJAS, 'readwrite', { durability: 'strict' });
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => erro(t.error || new Error('Não consegui gravar no celular.'));
    try { fazer((loja) => t.objectStore(loja)); } catch (e) { t.abort(); erro(e); }
  });
}

export async function abrir() {
  const r = indexedDB.open('meu-estoque', 3);
  // cria so o que falta: quem ja usa o app nao perde nada
  r.onupgradeneeded = () => {
    for (const l of LOJAS)
      if (!r.result.objectStoreNames.contains(l)) r.result.createObjectStore(l, { keyPath: l === 'fotos' || l === 'config' ? 'k' : 'id' });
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
const ouvintes = [];
/** Avisa depois de gravado. */
export const aoGravar = (f) => ouvintes.push(f);

/** Grava tudo de uma vez: ou entra tudo, ou nao entra nada. A memoria so muda depois de gravado. */
export async function gravar(g) {
  const { produtos = [], clientes = [], operacoes = [], fotos = {}, config = {}, apagarProdutos = [], apagarClientes = [], kits = [], apagarKits = [], pedidos = [] } = g;
  await transacao((loja) => {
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

export async function exportar() {
  const fotos = await pedir(bd.transaction('fotos').objectStore('fotos').getAll());
  return {
    formato: 'meu-estoque', versao: 1, data: new Date().toISOString(),
    produtos: [...dados.produtos.values()], clientes: [...dados.clientes.values()], operacoes: dados.operacoes,
    kits: [...dados.kits.values()], pedidos: [...dados.pedidos.values()], tipos: dados.config.tipos || [], marcas: dados.config.marcas || [],
    fotos: Object.fromEntries(fotos.map((f) => [f.k, f.v])),
  };
}

export async function restaurar(b) {
  // backup antigo nao tem pedidos
  if (b.pedidos != null && !pedidosValidos(b.pedidos)) throw new Error('O arquivo de backup está danificado.');
  epoca++;
  const s = dados.config.lojaSync;
  await transacao((loja) => {
    // o que ja foi trocado com a loja online recomeca: pedidos que nao estavam no backup voltam do servidor
    // o que ja foi pago nao se esquece, mesmo com a loja desligada
    if (s) loja('config').put({ k: 'lojaSync', v: { cursor: 0, enviados: {}, vitrine: '', cursorPagos: 0, pagos: s.pagos || {}, de: s.de, ocultos: s.ocultos } });
    for (const l of ['produtos', 'clientes', 'operacoes', 'fotos', 'kits', 'pedidos']) loja(l).clear();
    for (const l of ['produtos', 'clientes', 'operacoes']) b[l].forEach((x) => loja(l).put(x));
    (b.kits || []).forEach((x) => loja('kits').put(x));
    if (b.tipos) loja('config').put({ k: 'tipos', v: b.tipos });
    if (b.marcas) loja('config').put({ k: 'marcas', v: marcasDoBackup(b.marcas) });
    (b.pedidos || []).forEach((x) => loja('pedidos').put(x));
    for (const [k, v] of Object.entries(b.fotos || {})) if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) loja('fotos').put({ k, v });
  });
  await carregar();
  ouvintes.forEach((f) => f({}));
}
