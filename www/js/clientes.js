// Regras da tela Clientes. Sem tela e sem banco, testado em testes/clientes.test.js.
import { tipoDesenho } from './nucleo.js';
import { chaveTelefone, telefoneInteiro } from './pedidos.js';
import { chaveTipo, TIPOS_PADRAO } from './tipos.js';

/** Quem comprou ha mais tempo primeiro; quem nunca comprou no fim. `compras`: Map id -> { ultima }. */
export function haMaisTempo(clientes, compras) {
  const ultima = (c) => compras.get(c.id)?.ultima || '';
  return [...clientes].sort((a, b) => !ultima(a) - !ultima(b) || ultima(a).localeCompare(ultima(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function primeiroNome(nome) {
  const [a = '', b] = String(nome || '').trim().split(/\s+/);
  return b && /^(dona|d\.|seu|tia|tio)$/i.test(a) ? `${a} ${b}` : a;
}

/** Busca so com numeros acha o telefone, com ou sem parenteses, traco e 55. */
export function achaTelefone(busca, telefone) {
  const s = String(busca ?? '').trim();
  if (!/^[\d\s().+-]+$/.test(s)) return false;
  let q = s.replace(/\D/g, '').replace(/^0+/, '');
  if (s.startsWith('+') || q.length > 11) q = q.replace(/^55/, '');
  return q.length >= 3 && String(telefone ?? '').replace(/\D/g, '').includes(q);
}

/** O numero para o wa.me, ou ''. Com + ou 00 de outro pais vai como ela escreveu; daqui precisa do DDD. */
export function numeroZap(telefone) {
  const s = String(telefone ?? '').trim().replace(/^\(\s*\+/, '+'), n = s.replace(/\D/g, '').replace(/^0+/, '');
  if (/^(\+|00)/.test(s) && !n.startsWith('55')) return /^[\d\s().+-]+$/.test(s) && n.length >= 8 && n.length <= 15 ? n : '';
  return chaveTelefone(s) ? '55' + telefoneInteiro(s) : '';
}
/** Sem numero que sirva, abre o WhatsApp para ela escolher o contato. */
export const linkZap = (telefone, texto) => `https://wa.me/${numeroZap(telefone)}?text=${encodeURIComponent(texto)}`;
export const textoOi = (nome, loja) => `Oi, ${primeiroNome(nome)}! Tudo bem?${loja ? ` Esta é a minha loja: ${loja}` : ''}`;
export const textoRepor = (nome, produto) => `Oi, ${primeiroNome(nome)}! Ainda tem ${produto} ou já está acabando? Se quiser, separo mais para você.`;

const ACABA = ['creme', 'perfume']; // chaves de Cremes e Perfumes, e os desenhos de mesmo nome
const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const CERTOS = [...TIPOS_PADRAO, 'Kits'].map(chaveTipo);
// tipo que ela inventou ("Perfumaria", "Corpo e banho") nao diz sozinho: olha tambem o nome
function acaba(p, nome) {
  const tipo = p?.categoria ? chaveTipo(p.categoria) : '';
  return ACABA.includes(CERTOS.includes(tipo) ? tipo : tipoDesenho({ nome: p?.nome || nome || '', categoria: p?.categoria || '' }));
}

/**
 * Para cada cliente, a ultima compra de creme ou perfume, se foi entre 30 e 180 dias atras.
 * Mais antigas primeiro; com conversa ja aberta depois daquela compra, no fim.
 */
export function quemRepor({ clientes, operacoes, produtos }, hoje = new Date()) {
  const porId = new Map(produtos.map((p) => [p.id, p])), compras = new Map();
  for (const o of operacoes.filter((x) => !x.desfeita && x.clienteId).sort((a, b) => String(a.data).localeCompare(String(b.data)))) {
    if (o.motivo === 'venda') {
      if (!compras.has(o.clienteId)) compras.set(o.clienteId, []);
      compras.get(o.clienteId).push({ data: o.data, itens: o.itens.map((i) => ({ ...i })) });
    } else if (o.motivo === 'devolucao_cliente') {
      // a devolucao tira das compras mais recentes daquele produto
      for (const d of o.itens) {
        let falta = d.qtd;
        for (const v of [...(compras.get(o.clienteId) || [])].reverse()) for (const i of v.itens) {
          if (i.produtoId !== d.produtoId) continue;
          const tira = Math.min(falta, i.qtd);
          i.qtd -= tira;
          falta -= tira;
        }
      }
    }
  }
  const lista = [];
  for (const cliente of clientes) {
    for (const { data, itens } of [...(compras.get(cliente.id) || [])].reverse()) {
      const item = itens.find((i) => i.qtd > 0 && acaba(porId.get(i.produtoId), i.nome));
      if (!item) continue;
      const dias = Math.round((meiaNoite(hoje) - meiaNoite(new Date(data))) / 864e5);
      if (dias >= 30 && dias <= 180) {
        const abriu = new Date(cliente.abriuConversa || NaN) > new Date(data) ? cliente.abriuConversa : null;
        lista.push({ cliente, produto: porId.get(item.produtoId)?.nome || item.nome || 'produto', data, abriu });
      }
      break;
    }
  }
  return lista.sort((a, b) => !!a.abriu - !!b.abriu || a.data.localeCompare(b.data));
}
