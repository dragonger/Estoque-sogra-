// Tipos e marcas sao texto livre: aqui "creme", "Creme" e "Cremes" viram um so.
// Sem tela e sem banco, testado em testes/tipos.test.js.
import { semAcento, tipoDesenho } from './nucleo.js';

export const TIPOS_PADRAO = ['Joias', 'Semijoias', 'Perfumes', 'Cremes', 'Maquiagem'];

// palavras que a regra de plural estragaria
const EXCECOES = new Map([
  ...['lapis', 'tenis', 'anis', 'pires', 'oasis', 'onibus', 'bonus', 'virus', 'lilas', 'atlas', 'gratis', 'mais', 'pais'].map((p) => [p, p]),
  ['maes', 'mae'],
]);
const FINAIS = [[/(oes|aes)$/, 'ao'], [/eis$/, 'el'], [/ais$/, 'al'], [/ois$/, 'ol'], [/uis$/, 'ul'], [/ns$/, 'm'], [/([^s])s$/, '$1']];

// palavra ja sem acento e minuscula; ate 3 letras fica como esta
function singular(p) {
  if (EXCECOES.has(p)) return EXCECOES.get(p);
  if (p.length <= 3) return p;
  const f = FINAIS.find(([re]) => re.test(p));
  // colar/colares e arvore/arvores: tira tambem o "e" depois de r ou z
  return (f ? p.replace(f[0], f[1]) : p).replace(/([rz])e$/, '$1');
}

const palavras = (texto) => semAcento(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// texto so de simbolos continua distinto, em vez de virar chave vazia
export const chaveTipo = (texto) => palavras(texto).map(singular).join('') || semAcento(texto);
export const chaveMarca = (texto) => palavras(texto).join('') || semAcento(texto);

const limpar = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ');
const alfabetica = (a, b) => a.localeCompare(b, 'pt-BR');

// grafias distintas, a mais usada primeiro (empate: alfabetica)
function porUso(lista) {
  const n = new Map();
  for (const t of lista) n.set(t, (n.get(t) || 0) + 1);
  return [...n.keys()].sort((a, b) => n.get(b) - n.get(a) || alfabetica(a, b));
}

const padraoDe = (chave) => TIPOS_PADRAO.find((t) => chaveTipo(t) === chave);

function mesmaChave(chave, existentes, chaveDe) {
  return porUso([...(existentes || [])].filter((t) => limpar(t) && chaveDe(t) === chave))[0];
}

export function acharTipo(texto, existentes) {
  const t = limpar(texto);
  if (!t) return '';
  const chave = chaveTipo(t);
  return padraoDe(chave) ?? mesmaChave(chave, existentes, chaveTipo) ?? t;
}

// tipos gravados que parecem o mesmo; `separados` sao as chaves que ela disse serem diferentes
export function tiposRepetidos(produtos, separados = []) {
  const grupos = new Map();
  for (const { categoria } of produtos) {
    if (!limpar(categoria)) continue;
    const chave = chaveTipo(categoria);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(categoria);
  }
  const fora = new Set(separados);
  return [...grupos]
    .filter(([chave]) => !fora.has(chave))
    .map(([chave, lista]) => {
      const nomes = porUso(lista);
      return { chave, destino: padraoDe(chave) ?? nomes[0], nomes, quantos: lista.length };
    })
    .filter((g) => g.nomes.length > 1)
    .sort((a, b) => b.quantos - a.quantos || alfabetica(a.chave, b.chave));
}

export const MAX_TIPO = 60;

/** Todos os tipos que ela pode escolher: os do app, os dos produtos e os que ela criou e ainda nao usou. */
export function todosTipos(produtos, criados = []) {
  const usados = new Set([...produtos].map((p) => p.categoria).filter((t) => limpar(t)));
  const chaves = new Set([...TIPOS_PADRAO, ...usados].map(chaveTipo));
  for (const t of criados) if (limpar(t) && !chaves.has(chaveTipo(t))) { chaves.add(chaveTipo(t)); usados.add(t); }
  return [...TIPOS_PADRAO, ...[...usados].filter((t) => !TIPOS_PADRAO.includes(t)).sort(alfabetica)];
}

/** Nome de tipo novo: { erro }, { igual } se ja existe um que e o mesmo, ou { nome } pronto para gravar. */
export function conferirTipo(texto, existentes) {
  const t = limpar(texto).slice(0, MAX_TIPO).trim();
  if (!t) return { erro: 'Escreva o nome do tipo.' };
  if (chaveTipo(t) === chaveTipo('Kits')) return { erro: 'Kits já têm lugar próprio: em Produtos, toque em “Kit”.' };
  const lista = [...existentes], chave = chaveTipo(t);
  const igual = lista.find((x) => x === t) ?? padraoDe(chave) ?? mesmaChave(chave, lista, chaveTipo);
  return igual ? { igual } : { nome: t.charAt(0).toUpperCase() + t.slice(1) };
}

export const renomearTipo = (produtos, de, para) => [...produtos].filter((p) => p.categoria === de).map((p) => ({ ...p, categoria: para }));

// o que se gasta e se compra de novo. Tipo criado por ela: so se o tipo disser que e creme, perfume ou maquiagem.
// O nome so conta com o tipo vazio: "bolsa creme" e cor
const RECOMPRA = ['Cremes', 'Perfumes', 'Maquiagem'].map(chaveTipo), PECAS = ['Joias', 'Semijoias'].map(chaveTipo);
export function seRecompra({ categoria, nome }) {
  const c = chaveTipo(categoria || '');
  return RECOMPRA.includes(c) || (!PECAS.includes(c) && ['creme', 'perfume', 'batom'].includes(tipoDesenho({ nome: c ? palavras(categoria).map(singular).join(' ') : nome, categoria: '' })));
}
/** Aviso de quando acabar no cadastro novo: peca unica que nao se recompra nasce sem aviso, para nao nascer "Acabando". */
export const avisoPadrao = (qtd, p) => (qtd === 1 && !seRecompra(p) ? 0 : 1);

// so os produtos que mudam, em copias
export function juntarTipos(produtos, grupo) {
  const nomes = new Set(grupo.nomes);
  return [...produtos]
    .filter((p) => nomes.has(p.categoria) && p.categoria !== grupo.destino)
    .map((p) => ({ ...p, categoria: grupo.destino }));
}

// volta so o tipo: estoque, preco etc. ficam como estao agora
export function desfazerJuncao(antes, atuais) {
  return antes
    .filter((a) => atuais.has(a.id))
    .map((a) => ({ ...atuais.get(a.id), categoria: a.categoria }));
}
