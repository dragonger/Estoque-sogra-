import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../www/js/modelos.js';
import { entender } from '../www/js/ditado.js';
import { textoDaFoto } from '../www/js/telas-foto.js';

const m = { id: 'm1', nome: 'Brinco argola' };
const base = (id, extra = {}) => ({ id, nome: 'x', marca: '', categoria: 'Semijoias', preco: 5990, lotes: [{ validade: null, qtd: 2 }], codigos: ['1'], apelidos: [], ...extra });
const A = M.por(base('a'), m, 'Dourado'), B = M.por(base('b'), m, 'Prata'), C = M.por(base('c'), m, 'Rosé');
const solta = base('s', { nome: 'Colar' });

test('por monta nome, modelo e opcao sem mexer no resto', () => {
  assert.equal(A.nome, 'Brinco argola - Dourado');
  assert.deepEqual([A.modelo, A.opcao, A.preco, A.codigos, A.lotes], [m, 'Dourado', 5990, ['1'], [{ validade: null, qtd: 2 }]]);
  assert.equal(M.por(base('a'), { id: 'm', nome: '  Anel   fino ' }, ' Aro  16 ').nome, 'Anel fino - Aro 16');
});
test('nome completo cabe em 120 e nunca corta a opcao', () => {
  const p = M.por(base('a'), { id: 'm', nome: 'n'.repeat(300) }, 'o'.repeat(40));
  assert.equal(p.nome.length, 120);
  assert(p.nome.endsWith(' - ' + 'o'.repeat(40)));
  assert.equal(p.nome, p.modelo.nome + ' - ' + p.opcao);
  // corte no meio de espaco ou de emoji nao desencontra o nome
  for (const nome of ['a'.repeat(M.MAX_MODELO - 1) + ' b', 'a'.repeat(M.MAX_MODELO - 1) + '😀']) { const q = M.por(base('a'), { id: 'm', nome }, 'Azul'); assert.equal(q.nome, 'a'.repeat(M.MAX_MODELO - 1) + ' - Azul'); assert.equal(q.nome, q.modelo.nome + ' - ' + q.opcao); }
});
test('opcao vazia ou repetida, sem olhar acento, maiuscula e espaco', () => {
  assert.equal(M.erroOpcao('  ', []), 'vazia');
  assert.equal(M.erroOpcao(' rose ', ['Prata', 'Rosé']), 'repetida');
  assert.equal(M.erroOpcao('AZUL  claro', ['Azul claro']), 'repetida');
  assert.equal(M.erroOpcao('Azul', ['Azul claro']), null);
});
test('irmas: so do mesmo modelo; produto antigo e peca sozinha nao tem', () => {
  assert.deepEqual(M.irmas([A, B, solta, C], B).map((p) => p.id), ['a', 'c']);
  assert.deepEqual(M.irmas([A, B], solta), []);
  assert.deepEqual(M.irmas([A, solta], A), []);
  assert.equal(M.temModelo(solta), false);
  assert.equal(M.temModelo({ ...solta, modelo: m }), false);
});
test('renomear muda todas as pecas do modelo e so elas', () => {
  const outro = M.por(base('z'), { id: 'm2', nome: 'Brinco argola' }, 'Azul');
  const r = M.renomear([A, B, solta, outro], 'm1', 'Argola grande');
  assert.deepEqual(r.map((p) => [p.id, p.nome, p.modelo.nome]), [['a', 'Argola grande - Dourado', 'Argola grande'], ['b', 'Argola grande - Prata', 'Argola grande']]);
  assert.deepEqual(M.renomear([A, B], 'm1', 'Brinco argola'), []);
});
test('separar mantem o nome e desfaz o modelo que ficaria com uma peca', () => {
  const [so] = M.separar([A, B, C], B);
  assert.equal(M.separar([A, B, C], B).length, 1);
  assert.deepEqual([so.nome, 'modelo' in so, 'opcao' in so], ['Brinco argola - Prata', false, false]);
  assert.deepEqual(M.separar([A, B, solta], B).map((p) => [p.id, 'modelo' in p]), [['b', false], ['a', false]]);
  assert.deepEqual(M.separar([A, solta], A).map((p) => p.id), ['a']);
});
test('curto: uma linha, ate o limite', () => {
  assert.equal(M.curto(' aro 16\r\n100 ml ', 200), 'aro 16 100 ml');
  assert.equal(M.curto('x'.repeat(250), M.MAX_DETALHES).length, 200);
  assert.equal(M.curto(undefined, 10), '');
});
test('apelido do modelo vai para a opcao nova, e a voz pergunta', () => {
  const orig = { ...A, apelidos: ['argolinha', 'argolinha dourada'] };
  assert.deepEqual(M.apelidosGerais(orig), ['argolinha']);
  const r = entender('vendi uma argolinha', [orig, { ...B, apelidos: M.apelidosGerais(orig) }]);
  assert.equal(r.itens[0].produto, null);
  assert.deepEqual(r.itens[0].opcoes.map((p) => p.id).sort(), ['a', 'b']);
});
test('texto da foto: so com link', () => {
  assert.equal(textoDaFoto('Brinco argola - Prata', 'R$\u00a059,90', 'https://loja.exemplo/rosa#item/p:b'), 'Brinco argola - Prata, R$ 59,90. Para pedir pela loja: https://loja.exemplo/rosa#item/p:b');
  assert.equal(textoDaFoto('Brinco', 'R$ 1,00', ''), '');
});

test('nome do modelo sem a cor da peca original', () => {
  for (const [nome, opcao, sai] of [['Batom vermelho', 'Vermelho', 'Batom'], ['Brinco argola dourada', 'Dourado', 'Brinco argola'], ['Anel prata tamanho 16', 'tamanho 16', 'Anel prata'], ['Creme para mãos', 'Rosa', 'Creme para mãos'],
    ['Creme 100 ml', '100 ml', 'Creme'], ['Creme 100 ml', '10', 'Creme 100 ml'], ['Vermelho', 'vermelho', 'Vermelho'], ['Batom', '', 'Batom'], ['Colar de prata', 'Prata', 'Colar']]) assert.equal(M.semOpcao(nome, opcao), sai, nome + ' / ' + opcao);
});
test('detalhes guardam a quebra de linha', () => {
  assert.equal(M.textoLongo('  aro  16 \r\n 100 ml\n\n\n\nfim ', 200), 'aro 16\n100 ml\n\nfim');
  assert.equal(M.textoLongo('x'.repeat(250), M.MAX_DETALHES).length, 200);
  assert.equal(M.textoLongo(undefined, 9), '');
});
