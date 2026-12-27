// Cores e tamanhos do mesmo modelo. Cada opcao e um produto normal, com modelo: { id, nome } e opcao.
// Sem tela e sem banco: tudo aqui e testado em testes/modelos.test.js.
import { semAcento } from './nucleo.js';
import { parecidas } from './ditado.js';

export const MAX_OPCAO = 40, MAX_DETALHES = 200;
const SEPARA = ' - ';
// sobra sempre lugar para a maior opcao: o nome completo nunca passa de 120 nem corta a opcao
export const MAX_MODELO = 120 - SEPARA.length - MAX_OPCAO;

/** Uma linha so, ate max letras, sem partir um caractere de dois codigos (emoji). */
export const curto = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
/** Como curto, mas guarda a quebra de linha que ela digitou. */
export const textoLongo = (t, max) => String(t ?? '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
const igual = (a, b) => semAcento(curto(a, 120)) === semAcento(curto(b, 120));

export const temModelo = (p) => !!(p?.modelo?.id && p.opcao);
export const nomeCompleto = (modelo, opcao) => curto(modelo, MAX_MODELO) + SEPARA + curto(opcao, MAX_OPCAO);

/** "Batom vermelho" sem "Vermelho" = "Batom". Se a opcao nao esta no nome, ou o nome e so ela, fica como esta. */
export function semOpcao(nome, opcao) {
  const da = semAcento(opcao).split(/[^a-z0-9]+/).filter(Boolean), l = curto(nome, 120).split(' ');
  if (!da.length) return curto(nome, MAX_MODELO);
  const eh = (p) => { const s = semAcento(p).replace(/[^a-z0-9]+/g, ''); return !!s && da.some((o) => (o.length > 3 ? parecidas(s, o) >= 0.8 : s === o)); };
  const resto = l.filter((p) => !eh(p));
  while (resto.length && /^([-–,/]|de|da|do|na|no|cor|tamanho|tam\.?|em)$/i.test(resto.at(-1))) resto.pop();
  return curto(resto.length ? resto.join(' ') : nome, MAX_MODELO);
}

/** Todas as pecas do modelo, na ordem em que vieram. */
export const doModelo = (produtos, id) => produtos.filter((p) => temModelo(p) && p.modelo.id === id);
/** As outras opcoes do modelo desta peca. */
export const irmas = (produtos, p) => (temModelo(p) ? doModelo(produtos, p.modelo.id).filter((x) => x.id !== p.id) : []);

/** 'vazia', 'repetida' ou null. usadas: opcoes que as outras pecas do modelo ja tem. */
export const erroOpcao = (opcao, usadas) => (!curto(opcao, MAX_OPCAO) ? 'vazia' : usadas.some((u) => igual(u, opcao)) ? 'repetida' : null);

export const por = (p, modelo, opcao) => {
  const m = { id: modelo.id, nome: curto(modelo.nome, MAX_MODELO) }, o = curto(opcao, MAX_OPCAO);
  return { ...p, modelo: m, opcao: o, nome: nomeCompleto(m.nome, o) };
};
const tirar = ({ modelo, opcao, ...p }) => p;

/** Muda o nome do modelo em todas as pecas dele. Devolve so as que mudaram. */
export const renomear = (produtos, id, nome) => doModelo(produtos, id).filter((p) => p.modelo.nome !== curto(nome, MAX_MODELO)).map((p) => por(p, { id, nome }, p.opcao));

/** Tira a peca do modelo, com o mesmo nome. Se sobrar uma so, ela sai tambem. Devolve o que mudou. */
export function separar(produtos, p) {
  const outras = irmas(produtos, p);
  return [p, ...(outras.length === 1 ? outras : [])].map(tirar);
}

/** Apelidos que valem para o modelo todo ("argola", nao "argola dourada"): a opcao nova leva junto, para a voz perguntar qual e. */
export const apelidosGerais = (p, opcao = p.opcao) => {
  const da = semAcento(opcao).split(/[^a-z0-9]+/).filter(Boolean);
  return (p.apelidos || []).filter((a) => !semAcento(a).split(/[^a-z0-9]+/).some((x) => da.some((o) => parecidas(x, o))));
};
