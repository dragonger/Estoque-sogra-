// Marcas e as linhas de cada marca. A marca e a linha ficam no produto como texto; aqui se junta com as que ela criou.
// Criadas: [{ nome, linhas: [nome] }], em config.marcas. Sem tela e sem banco, testado em testes/marcas.test.js.
import { semAcento } from './nucleo.js';
import { chaveMarca as chave } from './tipos.js';

export const MAX_NOME = 60;
const limpar = (t) => String(t ?? '').trim().replace(/\s+/g, ' ');
const alfabetica = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
export const mesma = (a, b) => chave(a) === chave(b);

// criados mandam na grafia; dos so usados, vale a mais comum
function agrupar(criados, produtos, campo) {
  const g = new Map();
  for (const nome of criados) if (limpar(nome) && !g.has(chave(nome))) g.set(chave(nome), { nome, fixo: true, produtos: [] });
  for (const p of produtos) {
    if (!limpar(p[campo])) continue;
    const c = chave(p[campo]);
    if (!g.has(c)) g.set(c, { nome: p[campo], produtos: [] });
    g.get(c).produtos.push(p);
  }
  for (const x of g.values()) if (!x.fixo) {
    const n = new Map();
    for (const p of x.produtos) n.set(p[campo], (n.get(p[campo]) || 0) + 1);
    x.nome = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))[0][0];
  }
  return [...g.values()].sort(alfabetica);
}

/** [{ nome, quantos, linhas: [{ nome, quantos }] }] em ordem alfabetica, sem repetir "Avon" e "avon". */
export function todasMarcas(produtos, criadas = []) {
  return agrupar(criadas.map((m) => m.nome), produtos, 'marca').map((m) => ({
    nome: m.nome, quantos: m.produtos.length,
    linhas: agrupar(criadas.filter((x) => mesma(x.nome, m.nome)).flatMap((x) => x.linhas || []), m.produtos, 'linha').map((l) => ({ nome: l.nome, quantos: l.produtos.length })),
  }));
}
export const acharNome = (lista, nome) => (limpar(nome) ? lista.find((x) => mesma(x.nome, nome)) : undefined);

const partes = (t) => semAcento(t).split(/\s+/).filter(Boolean);
const casa = (alvo, ps) => { const c = semAcento(alvo); return ps.every((p) => c.includes(p)); };
// quem comeca pelo que ela digitou vem antes
const porComeco = (texto, nomeDe) => { const t = semAcento(texto).trim(), f = (x) => (semAcento(nomeDe(x)).startsWith(t) ? 0 : 1); return (a, b) => f(a) - f(b); };

export const buscarNome = (lista, texto) => lista.filter((x) => casa(x.nome, partes(texto))).sort(porComeco(texto, (x) => x.nome));

/** Marcas que batem com o texto e, se ela escreveu o nome de uma linha, a linha com a marca dela. */
export function buscarMarcas(marcas, texto) {
  const ps = partes(texto);
  const achadas = buscarNome(marcas, texto).map((m) => ({ marca: m.nome, linhas: m.linhas.length }));
  const linhas = !ps.length ? [] : marcas.filter((m) => !casa(m.nome, ps))
    .flatMap((m) => m.linhas.filter((l) => casa(`${m.nome} ${l.nome}`, ps)).map((l) => ({ marca: m.nome, linha: l.nome })));
  return [...achadas, ...linhas.sort(porComeco(texto, (x) => x.linha))];
}

/** { erro }, { igual } se ja existe a mesma, ou { nome } pronto para gravar. oQue: 'da marca' ou 'da linha'. */
export function conferirNome(texto, lista, oQue) {
  const t = limpar(texto).slice(0, MAX_NOME).trim();
  if (!t) return { erro: `Escreva o nome ${oQue}.` };
  const igual = acharNome(lista, t);
  // so o que veio todo em minuscula ganha maiuscula: "eudora" vira "Eudora", "O.U.i" fica como esta
  return igual ? { igual: igual.nome } : { nome: t === t.toLowerCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t };
}

/** Acrescenta a marca, e a linha se houver. Devolve a mesma lista quando nada muda. */
export function registrar(criadas, marca, linha = '') {
  if (!limpar(marca)) return criadas;
  const m = criadas.find((x) => mesma(x.nome, marca));
  if (!m) return [...criadas, { nome: marca, linhas: limpar(linha) ? [linha] : [] }];
  if (!limpar(linha) || m.linhas.some((l) => mesma(l, linha))) return criadas;
  return criadas.map((x) => (x === m ? { ...m, linhas: [...m.linhas, linha] } : x));
}

const daMarca = (produtos, marca) => [...produtos].filter((p) => limpar(p.marca) && mesma(p.marca, marca));

/** Muda o nome na lista e nos produtos. Devolve { produtos: so os que mudaram, marcas }. */
export function renomearMarca(produtos, criadas, de, para) {
  return {
    produtos: daMarca(produtos, de).filter((p) => p.marca !== para).map((p) => ({ ...p, marca: para })),
    marcas: registrar(criadas, de).map((m) => (mesma(m.nome, de) ? { ...m, nome: para } : m)),
  };
}
export function renomearLinha(produtos, criadas, marca, de, para) {
  return {
    produtos: daMarca(produtos, marca).filter((p) => limpar(p.linha) && mesma(p.linha, de) && p.linha !== para).map((p) => ({ ...p, linha: para })),
    marcas: registrar(criadas, marca, de).map((m) => (mesma(m.nome, marca) ? { ...m, linhas: m.linhas.map((l) => (mesma(l, de) ? para : l)) } : m)),
  };
}
export const apagarMarca = (criadas, marca) => criadas.filter((m) => !mesma(m.nome, marca));
export const apagarLinha = (criadas, marca, linha) => criadas.map((m) => (mesma(m.nome, marca) ? { ...m, linhas: m.linhas.filter((l) => !mesma(l, linha)) } : m));

/** O que veio de um backup: so o que tem a forma certa. */
export const marcasDoBackup = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((m) => m && typeof m.nome === 'string' && limpar(m.nome))
  .map((m) => ({ nome: m.nome, linhas: (Array.isArray(m.linhas) ? m.linhas : []).filter((l) => typeof l === 'string' && limpar(l)) }));
