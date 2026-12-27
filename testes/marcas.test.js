import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../www/js/marcas.js';
import * as N from '../www/js/nucleo.js';

const P = (id, marca, linha) => ({ id, marca, ...(linha ? { linha } : {}) });

test('dinheiro como no banco: os dois ultimos numeros sao centavos', () => {
  const digitar = (t) => [...t].reduce((v, c) => N.digitarDinheiro(v + c), '');
  assert.deepEqual(['2', '25', '2590', '123456', '0', '007'].map(digitar), ['0,02', '0,25', '25,90', '1.234,56', '0,00', '0,07']);
  assert.equal(N.digitarDinheiro('25,9', true), '2,59');
  assert.equal(N.digitarDinheiro('0,0', true), '');
  assert.equal(N.digitarDinheiro('abc'), '');
  assert.equal(digitar('99999999999'), '9.999.999,99');
  for (const c of [0, 7, 2590, 123456, 999999999]) assert.equal(N.lerDinheiro(N.dinheiroCampo(c)), c);
});

test('validade: escreve 01/28 e grava 2028-01', () => {
  const digitar = (t) => [...t].reduce((v, c) => N.digitarValidade(v + c), '');
  assert.deepEqual(['0', '01', '012', '0128', '328', '01289'].map(digitar), ['0', '01/', '01/2', '01/28', '03/28', '01/28']);
  assert.deepEqual(['01202', '012028', '0120289', '1229'].map(digitar), ['01/202', '01/28', '01/28', '12/29']); // ela pode escrever o ano inteiro
  assert.equal(N.lerValidade('01/202'), undefined);
  assert.equal(N.digitarValidade('01', true), '01');
  assert.equal(N.digitarValidade('01/2028'), '01/28');
  assert.deepEqual(['01/28', '', ' ', '13/28', '00/28', '01/2', '01'].map(N.lerValidade), ['2028-01', null, null, undefined, undefined, undefined, undefined]);
  assert.equal(N.validadeCampo('2028-01'), '01/28');
  assert.equal(N.validadeCampo(null), '');
});

test('todas as marcas: das criadas e dos produtos, sem repetir a grafia', () => {
  const ps = [P('a', 'avon', 'renew'), P('b', 'Avon'), P('c', 'Avon', 'Renew'), P('d', 'Eudora', 'Siàge'), P('e', '')];
  assert.deepEqual(M.todasMarcas(ps, [{ nome: 'Natura', linhas: ['Ekos'] }, { nome: 'AVON', linhas: ['Renew', 'Ultra'] }]), [
    { nome: 'AVON', quantos: 3, linhas: [{ nome: 'Renew', quantos: 2 }, { nome: 'Ultra', quantos: 0 }] },
    { nome: 'Eudora', quantos: 1, linhas: [{ nome: 'Siàge', quantos: 1 }] },
    { nome: 'Natura', quantos: 0, linhas: [{ nome: 'Ekos', quantos: 0 }] },
  ]);
  assert.equal(M.todasMarcas(ps)[0].nome, 'Avon');
});

test('a busca afunila, acha pela linha e poe na frente o que comeca igual', () => {
  const l = M.todasMarcas([], [{ nome: 'O Boticário', linhas: ['Nativa SPA'] }, { nome: 'Natura', linhas: ['Ekos'] }, { nome: 'Bio Natura', linhas: [] }]);
  const b = (t) => M.buscarMarcas(l, t).map((x) => x.linha || x.marca);
  assert.equal(b('').length, 3);
  assert.deepEqual(b('nat'), ['Natura', 'Bio Natura', 'Nativa SPA']);
  assert.deepEqual(b('natu'), ['Natura', 'Bio Natura']);
  assert.deepEqual(b('botic nativa'), ['Nativa SPA']);
  assert.deepEqual(b('boticario'), ['O Boticário']);
  assert.deepEqual(b('xyz'), []);
});

test('nome novo: avisa o repetido e so mexe em maiuscula quando veio tudo minusculo', () => {
  const l = [{ nome: 'Avon' }];
  assert.deepEqual(M.conferirNome(' eudora ', l, 'da marca'), { nome: 'Eudora' });
  assert.deepEqual(M.conferirNome('O.U.i', l, 'da marca'), { nome: 'O.U.i' });
  assert.deepEqual(M.conferirNome('AVON', l, 'da marca'), { igual: 'Avon' });
  assert.match(M.conferirNome(' ', l, 'da linha').erro, /da linha/);
});

test('registrar, renomear e apagar sem mexer no original', () => {
  const c = Object.freeze([Object.freeze({ nome: 'Avon', linhas: Object.freeze(['Renew']) })]);
  assert.equal(M.registrar(c, 'avon', 'RENEW'), c);
  assert.equal(M.registrar(c, ''), c);
  assert.deepEqual(M.registrar(c, 'avon', 'Ultra'), [{ nome: 'Avon', linhas: ['Renew', 'Ultra'] }]);
  assert.deepEqual(M.registrar(c, 'Natura', 'Ekos')[1], { nome: 'Natura', linhas: ['Ekos'] });
  const ps = [P('a', 'avon', 'renew'), P('b', 'Natura', 'Renew'), P('d', '')];
  assert.deepEqual(M.renomearMarca(ps, c, 'Avon', 'Avon Brasil'), { produtos: [P('a', 'Avon Brasil', 'renew')], marcas: [{ nome: 'Avon Brasil', linhas: ['Renew'] }] });
  // a linha de mesmo nome em outra marca nao muda
  assert.deepEqual(M.renomearLinha(ps, c, 'Avon', 'Renew', 'Renew Pro'), { produtos: [P('a', 'avon', 'Renew Pro')], marcas: [{ nome: 'Avon', linhas: ['Renew Pro'] }] });
  assert.deepEqual(M.renomearLinha(ps, [], 'Natura', 'Renew', 'X').marcas, [{ nome: 'Natura', linhas: ['X'] }]);
  assert.deepEqual(M.apagarLinha(c, 'Avon', 'Renew'), [{ nome: 'Avon', linhas: [] }]);
  assert.deepEqual(M.apagarMarca(c, 'avon'), []);
});

test('backup estragado nao derruba a lista', () => {
  assert.deepEqual(M.marcasDoBackup([null, 3, { nome: 1 }, { nome: 'Avon' }, { nome: 'Natura', linhas: ['Ekos', 7, ''] }]), [{ nome: 'Avon', linhas: [] }, { nome: 'Natura', linhas: ['Ekos'] }]);
  assert.deepEqual(M.marcasDoBackup('x'), []);
});
