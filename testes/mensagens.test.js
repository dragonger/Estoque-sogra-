import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemDoPedido, perguntaSeQuer, textoAcesso } from '../www/js/mensagens.js';

const HOJE = new Date(2026, 11, 25, 10), LINK = 'https://loja.teste/joana#pedido/ab';
const it = (nome, qtd, qtdAprovada, preco = 1000) => ({ produtoId: nome, nome, qtd, qtdAprovada, preco });
const ped = (extra = {}) => ({ id: 'x', nome: 'Rosa Dias', estado: 'aprovado', rev: 2, reservaAte: new Date(2027, 0, 1, 10).toISOString(), itens: [it('Batom', 2, 2)], ...extra });
const msg = (p, o) => mensagemDoPedido(p, o, HOJE).replace(/\u00a0/g, ' ');
const pago = (valor, extra = {}) => ({ estado: 'pago', valor, diferenca: 0, dobro: false, aDevolver: false, ...extra });

test('reservado: o que ficou, o que nao deu, total e prazo', () => {
  assert.equal(msg(ped({ itens: [it('Batom', 3, 2), it('Argola', 1, 0), it('Creme', 1, 1, 500)] })),
    'Oi, Rosa! Seu pedido está separado.\n\nGuardei para você:\n- 2 Batom\n- 1 Creme\n\nNão deu para guardar:\n- 1 Batom\n- 1 Argola\n\nTotal: R$ 25,00.\nEstá guardado até 01/01.\n\nQuando fica bom para você?');
  assert(!msg(ped()).includes('Não deu'));
  assert(!msg(ped({ itens: [it('Batom', 1, 1, null)] })).includes('Total'));
  assert(msg(ped({ itens: [it('Batom', 1, 1), it('Creme', 1, 1, null)] })).includes('Total: R$ 10,00, fora o que ainda está sem preço.'));
});

test('link: so quando confirmado; pagamento no link so se da para pagar e ninguem pagou', () => {
  const t = msg(ped(), { link: LINK, pagarNoLink: true });
  assert(t.includes(`Seu pedido: ${LINK}\nO pagamento aparece no link.`));
  assert(!msg(ped(), { pagarNoLink: true }).includes('link'));
  assert(!msg(ped(), { link: LINK }).includes('pagamento'));
  assert(!msg(ped({ itens: [it('Batom', 1, 1, 0)] }), { link: LINK, pagarNoLink: true }).includes('pagamento'));
  // o servidor nao aceita um segundo pagamento
  for (const g of [pago(2000), pago(500, { diferenca: -1500 }), { estado: 'contestado', valor: 2000 }]) assert(!msg(ped(), { link: LINK, pagarNoLink: true, pagamento: g }).includes('O pagamento'));
});

test('dinheiro: pago, em parte, contestado, em dobro e devolvido', () => {
  assert(msg(ped(), { pagamento: pago(2000) }).includes('Já está pago.'));
  const parte = msg(ped(), { pagamento: pago(500, { diferenca: -1500 }) });
  assert(parte.includes('Já recebi R$ 5,00. Falta R$ 15,00.') && !parte.includes('Total'), parte);
  for (const g of [{ estado: 'contestado', valor: 2000 }, { estado: 'devolvido', valor: 2000 }, pago(4000, { diferenca: 2000, dobro: true })]) {
    const t = msg(ped(), { pagamento: g });
    assert(!/R\$|pago|recebi/i.test(t) && t.includes('Quando fica bom para você?'), t);
  }
});

test('nunca manda pagar', () => {
  for (const estado of ['novo', 'aprovado', 'recusado', 'cancelado']) for (const g of [null, pago(500, { diferenca: -1500 })])
    assert(!/pague|pagar|faça o pix/i.test(msg(ped({ estado }), { pagamento: g, link: LINK, pagarNoLink: true })));
});

test('recusado e cancelado: curto, sem motivo; dinheiro so quando ha o que devolver', () => {
  for (const estado of ['recusado', 'cancelado']) {
    const p = ped({ estado, motivo: 'A pessoa desistiu' }), t = msg(p);
    assert(t.startsWith('Oi, Rosa!') && !t.includes('desistiu') && !t.includes('dinheiro') && !t.includes('http'), t);
    assert(msg(p, { pagamento: pago(2000, { aDevolver: true }), link: LINK }).includes('O dinheiro que você pagou vai ser devolvido.\n\nSeu pedido: ' + LINK));
    assert(!msg(p, { pagamento: { estado: 'devolvido', valor: 2000, aDevolver: false } }).includes('dinheiro'));
  }
  assert.equal(msg(ped({ estado: 'novo' })), 'Oi, Rosa! Recebi seu pedido.');
  assert.equal(msg(ped({ estado: 'entregue' })), '');
});

test('reserva vencida: pergunta se ainda quer, menos para quem pagou ou marcou dia', () => {
  const velho = { reservaAte: new Date(2026, 11, 20).toISOString() };
  assert.equal(msg(ped(velho), { link: LINK }), 'Oi, Rosa! Seu pedido ainda está separado: 2 Batom. Ainda quer?');
  assert.equal(msg(ped({ ...velho, itens: ['A', 'B', 'C'].map((n) => it(n, 1, 1)) })), 'Oi, Rosa! Seu pedido ainda está separado: 1 A, 1 B e 1 C. Ainda quer?');
  assert.equal(msg(ped({ ...velho, itens: ['A', 'B', 'C', 'D'].map((n) => it(n, 1, 1)) })), 'Oi, Rosa! Seu pedido ainda está separado. Ainda quer?');
  assert(perguntaSeQuer(ped({ ...velho, dia: '2026-12-24' }), null, HOJE));
  for (const [p, g] of [[ped(velho), pago(500, { diferenca: -1500 })], [ped({ ...velho, dia: '2026-12-25' }), null]]) {
    assert(!perguntaSeQuer(p, g, HOJE));
    const t = msg(p, { pagamento: g });
    assert(!t.includes('Ainda quer?') && !t.includes('guardado até'), t);
  }
});

// na 1.17 a mensagem passou a dizer o dia combinado
test('com dia marcado nao pergunta quando fica bom', () => {
  const t = msg(ped({ dia: '2026-12-28' }));
  assert(!t.includes('Quando fica bom'), t);
  assert(msg(ped({ dia: '2026-12-24' })).includes('Quando fica bom'));
});

test('nome: "Dona Rosa" nao vira "Oi, Dona!"', () => {
  assert(msg(ped({ nome: 'Dona Rosa Dias' })).startsWith('Oi, Dona Rosa!'));
});

test('acesso da loja: o link, o prazo e o pedido de nao repassar', () => {
  assert.equal(textoAcesso('Rosa Dias', 'https://loja.teste/joana#entrar/ab'),
    'Oi, Rosa! Este é o seu link para entrar na sua conta da loja: https://loja.teste/joana#entrar/ab\nEle vale por 7 dias e só funciona uma vez. Não mande para outra pessoa.');
});

test('com dia marcado a mensagem diz o dia', () => {
  assert(msg(ped({ dia: '2026-12-25' })).includes('Combinado para hoje.'));
  assert(msg(ped({ dia: '2026-12-31', entrega: 'retirar' })).includes('Combinado para quinta-feira, 31/12. É só vir buscar.'));
  assert(msg(ped({ dia: '2026-12-31', entrega: 'entregar' })).includes('Combinado para quinta-feira, 31/12. Eu entrego.'));
  assert(!msg(ped({ dia: '2026-12-24' })).includes('Combinado'));
  assert(!msg(ped()).includes('Combinado'));
});
