// Textos de WhatsApp dos pedidos. Sem tela e sem banco: tudo aqui e testado em testes/mensagens.test.js.
// O aplicativo so abre a conversa com o texto; quem manda e ela.
import { primeiroNome } from './clientes.js';
import { dinheiro, linhasOperacao, totalOperacao } from './nucleo.js';
import { dataDoDia, diaDe, passouDoPrazo, reservaVencida, totalPedido } from './pedidos.js';

const CURTA = 3; // ate aqui a lista cabe numa frase
const peca = (q, i) => `${q} ${i.nome}`;
const frase = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);
const lista = (titulo, l) => (l.length ? [titulo, ...l.map((x) => `- ${x}`)].join('\n') : '');
const juntar = (partes) => partes.filter(Boolean).join('\n\n');

/** Resumo de uma venda para a cliente. deve: so o que ficou desta compra. Divida antiga, custo e lucro nunca entram. */
export function textoResumo(op, deve = 0) {
  const linhas = linhasOperacao(op), total = totalOperacao(op), semPreco = linhas.some((l) => l.valor == null);
  const item = (l) => `${l.qtd} ${l.itens && !/^kit\b/i.test(l.nome) ? 'Kit ' : ''}${l.nome}${l.valor == null ? '' : l.valor ? `: ${dinheiro(l.valor * l.qtd)}` : ': brinde'}`;
  const para = op.combinado ? `, para ${dataDoDia(op.combinado).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : '';
  return juntar([
    `Oi, ${primeiroNome(op.clienteNome)}!`,
    lista('Sua compra:', linhas.map(item)),
    [total && `Total: ${dinheiro(total)}${semPreco ? ', fora o que está sem preço' : ''}.`, deve > 0 && `Ficou para pagar: ${dinheiro(deve)}${para}.`].filter(Boolean).join('\n'),
    'Obrigada!',
  ]);
}

/** So quem nao pagou nada pela loja: com dinheiro no meio, ela combina a entrega. */
export const perguntaSeQuer = (p, pagamento = null, agora = new Date()) => reservaVencida(p, agora) && !pagamento;

// Contestado, devolvido ou pago em dobro: o valor ela confere no Mercado Pago, aqui so se combina.
function dinheiroDo(p, pagamento) {
  const total = totalPedido(p);
  if (!total) return '';
  if (!pagamento) return `Total: ${dinheiro(total)}${p.itens.some((i) => i.qtdAprovada && i.preco == null) ? ', fora o que ainda está sem preço' : ''}.`;
  if (pagamento.estado !== 'pago' || pagamento.dobro) return '';
  return pagamento.diferenca < 0 ? `Já recebi ${dinheiro(pagamento.valor)}. Falta ${dinheiro(-pagamento.diferenca)}.` : 'Já está pago.';
}

/** Vai junto com o link de entrada na conta da loja. */
export const textoAcesso = (nome, url) => `Oi, ${primeiroNome(nome)}! Este é o seu link para entrar na sua conta da loja: ${url}\nEle vale por 7 dias e só funciona uma vez. Não mande para outra pessoa.`;

/**
 * Texto para a cliente, conforme o estado do pedido. '' se nao ha o que mandar (entregue).
 * pagamento: o de pagamentoDo() ou null; link: '' enquanto o servidor nao confirmou; pagarNoLink: a loja aceita Pix e cartao.
 */
export function mensagemDoPedido(p, { pagamento = null, link = '', pagarNoLink = false } = {}, agora = new Date()) {
  const oi = `Oi, ${primeiroNome(p.nome)}!`;
  if (p.estado === 'novo') return `${oi} Recebi seu pedido.`;
  if (p.estado === 'recusado' || p.estado === 'cancelado') {
    // o motivo nunca entra: pode ser "A pessoa desistiu"
    return juntar([
      `${oi} ${p.estado === 'recusado' ? 'Desta vez não vai dar para seguir com o seu pedido.' : 'A reserva do seu pedido foi cancelada.'} Se quiser ver outra peça, é só me chamar.`,
      pagamento?.aDevolver && 'O dinheiro que você pagou vai ser devolvido.',
      link && `Seu pedido: ${link}`,
    ]);
  }
  if (p.estado !== 'aprovado') return '';
  const vao = p.itens.filter((i) => i.qtdAprovada).map((i) => peca(i.qtdAprovada, i));
  if (perguntaSeQuer(p, pagamento, agora)) return `${oi} Seu pedido ainda está separado${vao.length <= CURTA ? `: ${frase(vao)}` : ''}. Ainda quer?`;
  const fora = p.itens.filter((i) => i.qtdAprovada < i.qtd).map((i) => peca(i.qtd - i.qtdAprovada, i));
  const ate = passouDoPrazo(p, agora) ? '' : `Está guardado até ${new Date(p.reservaAte).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}.`;
  return juntar([
    `${oi} ${fora.length ? 'Consegui separar só uma parte do seu pedido.' : 'Seu pedido está separado.'}`,
    lista('Guardei para você:', vao),
    lista('Não deu para guardar:', fora),
    [dinheiroDo(p, pagamento), ate].filter(Boolean).join('\n'),
    p.dia >= diaDe(agora) && `Combinado para ${p.dia === diaDe(agora) ? 'hoje' : dataDoDia(p.dia).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}. ${p.entrega === 'entregar' ? 'Eu entrego.' : 'É só vir buscar.'}`,
    link && `Seu pedido: ${link}${pagarNoLink && !pagamento && totalPedido(p) ? '\nO pagamento aparece no link.' : ''}`,
    // com dia marcado, perguntar de novo confunde; em parte e ja pago, ela ja se comprometeu: sem pergunta
    !(p.dia >= diaDe(agora)) && (!fora.length ? 'Quando fica bom para você?' : pagamento?.estado !== 'pago' && 'Assim serve? Se sim, quando fica bom para você?'),
  ]);
}
