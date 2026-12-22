// So para a demonstracao: enche o banco vazio com os dados de exemplo de ../dados.js.
import { dados, gravar } from './banco.js';
import * as N from './nucleo.js';
export async function semear() {
  if (dados.produtos.size) return;
  const D = window.D;
  const produtos = D.produtos.map((p) => ({ id: p.id, nome: p.nome, marca: p.marca, categoria: p.tipo, preco: p.preco, custo: p.custo, minimo: p.minimo,
    codigos: [p.codigo], apelidos: [], criado: D.operacoes.at(-1).data.toISOString(), lotes: p.qtd ? [{ validade: p.validade, qtd: p.qtd }] : [] }));
  const kits = D.kits.map((k) => ({ id: k.id, nome: k.nome, preco: k.preco, apelidos: [], itens: k.itens.map((i) => ({ produtoId: i.id, qtd: i.qtd })) }));
  const pk = new Map(kits.map((k) => [k.id, k])), pp = new Map(produtos.map((p) => [p.id, p]));
  // as vendas de exemplo ja estao descontadas do estoque: aplica sobre uma copia com folga e grava so a operacao
  const folga = (id) => ({ ...pp.get(id), lotes: [{ validade: null, qtd: 999 }] });
  const operacoes = D.operacoes.map((o) => {
    const a = N.abrirKits(o.linhas.map((l) => (pk.has(l.id) ? { kitId: l.id, qtd: l.qtd, valor: l.valor } : { produtoId: l.id, qtd: l.qtd, valor: o.tipo === 'perda' ? null : l.valor })), (i) => pk.get(i), folga);
    return { ...N.aplicar({ motivo: o.tipo === 'entrada' ? 'compra' : o.tipo, itens: a.itens, kits: a.kits, cliente: o.cliente ? D.cliente(o.cliente) : null, data: o.data.toISOString() }, folga).operacao, id: o.id };
  });
  await gravar({ produtos, kits, operacoes, clientes: D.clientes.map((c) => ({ ...c, obs: '' })) });
}
