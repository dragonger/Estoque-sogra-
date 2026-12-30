// Pix direto na chave da vendedora: a chave, a marca no pedido e o que vai para a loja.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../www/js/pix.js';
import * as P from '../www/js/pedidos.js';
import * as L from '../www/js/loja.js';

const UUID = '123e4567-e89b-12d3-a456-426614174000';

test('cada tipo de chave vira o formato do banco', () => {
  for (const [tipo, entrada, chave, na] of [
    ['celular', '11 98888-7777', '+5511988887777', '(11) 98888-7777'], ['celular', '+55 (11) 98888-7777', '+5511988887777', '(11) 98888-7777'],
    ['celular', '55 98888-7777', '+5555988887777', '(55) 98888-7777'], 
    ['cpf', '529.982.247-25', '52998224725', '529.982.247-25'], ['cnpj', '11.222.333/0001-81', '11222333000181', '11.222.333/0001-81'],
    ['email', ' Joana@Exemplo.COM ', 'joana@exemplo.com', 'joana@exemplo.com'], ['aleatoria', UUID.toUpperCase(), UUID, UUID], ['aleatoria', UUID.replaceAll('-', ''), UUID, UUID],
  ]) {
    assert.equal(X.normalizarChave(tipo, entrada), chave, entrada);
    assert.equal(X.formatarChave(tipo, chave), na);
    assert.equal(X.tipoDe(chave), tipo);
  }
});

test('chave errada nao passa, com frase para a tela', () => {
  for (const [tipo, entrada, frase] of [['', 'x', /tipo/], ['cpf', '', /Escreva/], ['celular', '98888-7777', /começando com 9/], ['celular', 'meu numero 11988887777', /DDD/], ['celular', '11 3333-4444', /começando com 9/], ['celular', '11 88888-7777', /começando com 9/],
    ['cpf', '529.982.247-24', /CPF/], ['cpf', '111.111.111-11', /CPF/], ['cpf', '11988887777', /CPF/], ['cnpj', '11.222.333/0001-80', /CNPJ/],
    ['email', 'joana@exemplo', /e-mail/], ['email', 'joão@exemplo.com', /e-mail/], ['email', 'a'.repeat(70) + '@exemplo.com', /e-mail/], ['aleatoria', UUID.slice(1), /aleatória/]])
    assert.throws(() => X.normalizarChave(tipo, entrada), frase, `${tipo} ${entrada}`);
});

test('nome e cidade sem acento e cortados; a vitrine so leva chave, nome e cidade', () => {
  for (const [de, para] of [['  Joana   Conceição dos Santos Araújo ', 'Joana Conceicao'], ['Joana Aparecida Ferreira e Silva', 'Joana Aparecida Ferreira'],
    ['Joana Maria de Albuquerque Cavalcanti', 'Joana Maria'], ['Joana Conceição dos Santos', 'Joana Conceicao'], ['Joana de Souza', 'Joana de Souza'], ['J'.repeat(30), 'J'.repeat(25)]]) assert.equal(X.nomePix(de), para, de);
  assert.equal(X.semAcentoPix('São José dos Campos 🌷', X.MAX_CIDADE), 'Sao Jose dos Ca');
  const pix = { tipo: 'celular', chave: '+5511988887777', nome: 'Joana', cidade: 'Santos' };
  const loja = { nome: 'L', vendedora: 'Joana', whatsapp: '', aberta: false, pix }, vazio = { produtos: [], kits: [], pedidos: [] };
  assert.deepEqual(L.montarVitrine(loja, vazio).pix, { chave: '+5511988887777', nome: 'Joana', cidade: 'Santos' });
  for (const ruim of [null, undefined, { ...pix, chave: '988' }, { ...pix, nome: '🌷' }, { ...pix, cidade: '' }]) assert.equal(L.montarVitrine({ ...loja, pix: ruim }, vazio).pix, null);
  assert.deepEqual(X.pixDoServidor({ chave: '52998224725', nome: 'Joana', cidade: 'Santos' }), { tipo: 'cpf', chave: '52998224725', nome: 'Joana', cidade: 'Santos' });
  assert.equal(X.pixDoServidor(null), null);
  assert.equal(X.tipoDe('+551133334444'), 'celular'); // o que o servidor aceita continua sendo lido
});

const aprovado = (extra = {}) => ({ id: 'p', codigo: 1, rev: 2, estado: 'aprovado', nome: 'Rosa', criado: '2026-12-25T10:00:00.000Z', reservaAte: '2027-01-01T10:00:00.000Z',
  itens: [{ produtoId: 'a', nome: 'Creme', qtd: 3, qtdAprovada: 2, preco: 1000, pos: 0 }], fechado: { itens: [{ produtoId: 'a', qtd: 2 }], kits: [] }, loja: { id: 'x', numero: 1001, itens: 1 }, ...extra });

test('"Recebi o Pix": vale o total aprovado, sobe a rev, da para desfazer e para devolver', () => {
  const p = P.receberPix(aprovado(), new Date('2026-12-26T12:00:00Z'));
  assert.deepEqual([p.pixRecebido, p.rev, L.resumo(p).pagoDireto], [{ valor: 2000, quando: '2026-12-26T12:00:00.000Z' }, 3, 2000]);
  assert.throws(() => P.receberPix(p), /já está marcado/);
  assert.throws(() => P.receberPix({ ...aprovado(), estado: 'novo' }), /Não dá/);
  assert.throws(() => P.receberPix(aprovado({ itens: [{ qtd: 1, qtdAprovada: 1, preco: null }] })), /sem preço/);
  const sem = P.desfazerPix(p);
  assert.deepEqual([sem.pixRecebido, sem.rev, L.resumo(sem).pagoDireto], [null, 4, 0]);
  assert.throws(() => P.desfazerPix({ ...p, estado: 'entregue' }), /entrega/);
  assert.throws(() => P.devolverPix(p), /devolver/);
  const volta = P.devolverPix(P.cancelar(p));
  assert.deepEqual([volta.pixRecebido.devolvido, L.resumo(volta).pagoDireto], [2000, 0]);
  assert.equal(P.devolverPix(volta, true).pixRecebido.devolvido, undefined);
  assert(P.pedidosValidos([p, sem, volta]));
  for (const ruim of [{ valor: 0, quando: p.criado }, { valor: 10, quando: 'ontem' }, { valor: 10, quando: p.criado, devolvido: 11 }, 5]) assert(!P.pedidosValidos([{ ...p, pixRecebido: ruim }]), JSON.stringify(ruim));
});

test('o Pix direto conta como pagamento, sozinho ou junto com o Mercado Pago', () => {
  const p = P.receberPix(aprovado()), mp = (x) => [{ id: '1', forma: 'cartao', estado: 'pago', valor: 2000, devolvido: 0, ...x }];
  assert.deepEqual(L.pagamentoDo(null, p), { estado: 'pago', forma: 'Pix', valor: 2000, devolvidoEmParte: 0, dobro: false, diferenca: 0, aDevolver: false, direto: true });
  const os2 = L.pagamentoDo(mp(), p);
  assert.deepEqual([os2.valor, os2.forma, os2.dobro, os2.diferenca, os2.direto, os2.mp], [4000, 'cartão e Pix', true, 2000, true, true]);
  const cancelado = P.cancelar(p);
  assert.equal(L.pagamentoDo(null, cancelado).aDevolver, true);
  const devolvido = L.pagamentoDo(null, P.devolverPix(cancelado));
  assert.deepEqual([devolvido.estado, devolvido.valor, devolvido.aDevolver, devolvido.direto], ['devolvido', 2000, false, undefined]);
  const falta = L.pagamentoDo(mp(), P.devolverPix(cancelado));
  assert.deepEqual([falta.aDevolver, falta.valor, falta.direto], [true, 2000, undefined]);
  assert.equal(L.pagamentoDo(mp({ estado: 'contestado' }), p).estado, 'contestado');
  // cartao contestado nao esconde o Pix que ela precisa devolver
  const briga = L.pagamentoDo(mp({ estado: 'contestado' }), cancelado);
  assert.deepEqual([briga.estado, briga.aDevolver, briga.direto], ['contestado', true, true]);
  assert.equal(L.pagamentoDo(mp({ estado: 'contestado' }), P.devolverPix(cancelado)).aDevolver, false);
  assert.deepEqual([devolvido.soDireto, L.pagamentoDo(mp({ estado: 'devolvido', devolvido: 2000 }), P.devolverPix(cancelado)).soDireto], [true, undefined]);
  // marca toda devolvida (backup antigo recuperado): da para marcar de novo
  assert.equal(P.receberPix({ ...p, pixRecebido: { ...p.pixRecebido, devolvido: 2000 } }).pixRecebido.devolvido, undefined);
  assert.equal(L.pagamentoDo(null, P.desfazerPix(p)), null);
});

test('pedido que volta da loja traz o Pix direto, so se for um numero que faz sentido', () => {
  const remoto = { id: 'a1', numero: 1001, nome: 'Rosa', estado: 'aprovado', itens: [{ t: 'p', id: 'a', nome: 'Creme', qtd: 1, preco: 1000 }] };
  const ler = (pagoDireto) => L.pedidoDaLoja({ ...remoto, pagoDireto }, { clientes: [], pedidos: [] });
  assert.equal(ler(1000).pixRecebido.valor, 1000);
  assert(P.pedidosValidos([ler(1000)]));
  for (const ruim of [0, undefined, -1, '1000', 1.5, 2e9]) assert(!('pixRecebido' in ler(ruim)), String(ruim));
});
