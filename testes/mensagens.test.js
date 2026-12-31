import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemDoPedido, perguntaSeQuer, textoAcesso, textoResumo } from '../www/js/mensagens.js';
import { restoDaCompra, venderNaConta } from '../www/js/contas.js';

const HOJE = new Date(2026, 11, 25, 10), LINK = 'https://loja.teste/joana#pedido/ab';
const it = (nome, qtd, qtdAprovada, preco = 1000) => ({ produtoId: nome, nome, qtd, qtdAprovada, preco });
const ped = (extra = {}) => ({ id: 'x', nome: 'Rosa Dias', estado: 'aprovado', rev: 2, reservaAte: new Date(2027, 0, 1, 10).toISOString(), itens: [it('Batom', 2, 2)], ...extra });
const msg = (p, o) => mensagemDoPedido(p, o, HOJE).replace(/\u00a0/g, ' ');
const pago = (valor, extra = {}) => ({ estado: 'pago', valor, diferenca: 0, dobro: false, aDevolver: false, ...extra });

test('reservado: o que ficou, o que nao deu, total e prazo', () => {
  assert.equal(msg(ped({ itens: [it('Batom', 3, 2), it('Argola', 1, 0), it('Creme', 1, 1, 500)] })),
    'Oi, Rosa! Consegui separar só uma parte do seu pedido.\n\nGuardei para você:\n- 2 Batom\n- 1 Creme\n\nNão deu para guardar:\n- 1 Batom\n- 1 Argola\n\nTotal: R$ 25,00.\nEstá guardado até 01/01.\n\nAssim serve? Se sim, quando fica bom para você?');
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

test('em parte: ja pago ou com dia marcado nao pergunta; pedido inteiro continua como era', () => {
  const parte = { itens: [it('Batom', 2, 1)] }, abre = 'Oi, Rosa! Consegui separar só uma parte do seu pedido.';
  assert(msg(ped(parte), { pagamento: { estado: 'devolvido', valor: 1000 } }).endsWith('Assim serve? Se sim, quando fica bom para você?'));
  for (const t of [msg(ped(parte), { pagamento: pago(1000) }), msg(ped({ ...parte, dia: '2026-12-28' }))])
    assert(t.startsWith(abre) && !t.includes('Assim serve') && !t.includes('Quando fica bom') && !t.includes('quando fica bom'), t);
  assert(msg(ped({ ...parte, dia: '2026-12-24' })).endsWith('Assim serve? Se sim, quando fica bom para você?'));
  const inteiro = msg(ped());
  assert(inteiro.startsWith('Oi, Rosa! Seu pedido está separado.') && inteiro.endsWith('\n\nQuando fica bom para você?') && !inteiro.includes('Assim serve'), inteiro);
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

// 1.18: resumo da venda para a cliente
const venda = (itens, extra = {}) => ({ clienteNome: 'Rosa Dias', itens, ...extra });
const v = (nome, qtd, valor, extra = {}) => ({ produtoId: nome, nome, qtd, valor, ...extra });
const resumo = (op, deve) => textoResumo(op, deve).replace(/\u00a0/g, ' ');

test('resumo: tudo pago, nada pago e parte paga', () => {
  const op = venda([v('Creme', 2, 2590, { custo: 1300 }), v('Batom', 1, 1990, { custo: 800 })]);
  assert.equal(resumo(op), 'Oi, Rosa!\n\nSua compra:\n- 2 Creme: R$ 51,80\n- 1 Batom: R$ 19,90\n\nTotal: R$ 71,70.\n\nObrigada!');
  assert(resumo(op, 7170).includes('Total: R$ 71,70.\nFicou para pagar: R$ 71,70.'));
  assert(resumo({ ...op, combinado: '2027-01-10' }, 2170).includes('Ficou para pagar: R$ 21,70, para 10/01.'));
  assert(!/custo|lucro|13,00|deve/i.test(resumo(op, 2170)));
});

test('resumo: credito parcial e total usam o que sobrou desta compra, e divida antiga nao entra', () => {
  const rosa = { id: 'r', nome: 'Rosa', conta: { pagamentos: [] } };
  const deve = (saldoAntes) => {
    const r = venderNaConta({ id: 'o', data: '2026-12-25T10:00:00Z', clienteId: 'r', itens: [] }, rosa, { total: 5000, combinado: '2027-01-10', saldo: saldoAntes }, HOJE);
    return restoDaCompra(r.operacao.naConta, saldoAntes + r.operacao.naConta);
  };
  assert.deepEqual([deve(-2000), deve(-5000), deve(-9000), deve(0), deve(30000)], [3000, 0, 0, 5000, 5000]);
  assert(!resumo(venda([v('Creme', 1, 5000)]), 0).includes('Ficou'));
});

test('resumo: kit, peca sem preco e brinde', () => {
  const op = venda([v('Creme', 1, 3000, { kit: 0 }), v('Batom', 1, 4000, { kit: 0 }), v('Anel', 1, null), v('Amostra', 1, 0)], { kits: [{ nome: 'Presente', qtd: 1, valor: 7000 }] });
  assert.equal(resumo(op), 'Oi, Rosa!\n\nSua compra:\n- 1 Kit Presente: R$ 70,00\n- 1 Anel\n- 1 Amostra: brinde\n\nTotal: R$ 70,00, fora o que está sem preço.\n\nObrigada!');
  assert(!resumo(venda([v('Anel', 1, null)])).includes('Total'));
});
