// Regras do backup online no app. O caminho inteiro, com internet ruim e troca de celular, esta na parte "copia" de ponta-a-ponta.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decidir, montarLote, MAX_LOTE, MAX_MUDANCAS, MAX_REGISTRO } from '../www/js/copia.js';

test('lote: respeita o tamanho e a quantidade, contando acentos em bytes', () => {
  assert.deepEqual(montarLote([]), { vao: [], grandes: [] });
  assert.equal(montarLote(Array(250).fill('{}')).vao.length, MAX_MUDANCAS);
  const meio = 'x'.repeat(MAX_LOTE / 2 - 10);
  assert.deepEqual(montarLote([meio, meio, 'y'.repeat(50)]).vao, [0, 1]);
  assert.deepEqual(montarLote([meio, 'ã'.repeat(MAX_LOTE / 2 - 10)]).vao, [0]);
});

test('lote: registro grande vai sozinho; grande demais fica de fora sem segurar os outros', () => {
  const grande = 'x'.repeat(MAX_LOTE + 1), demais = 'x'.repeat(MAX_REGISTRO + 1);
  assert.deepEqual(montarLote([grande, 'a']).vao, [0]);
  assert.deepEqual(montarLote(['a', grande]).vao, [0]);
  assert.deepEqual(montarLote([demais, 'a', 'b']), { vao: [1, 2], grandes: [0] });
});

test('ao ligar: nunca envia sozinho um celular vazio ou mais velho que o backup', () => {
  const s = (x = {}) => ({ seq: 9, numero: 5, aparelho: 'a', resumo: 'r5', pontos: [{ seq: 9 }], ...x }), antes = { aparelho: 'a', numero: 5, tentados: ['r5'] };
  assert.equal(decidir({ s: s({ seq: 0, pontos: [], aparelho: null }), aqui: false }), 'comecar');
  assert.equal(decidir({ s: s({ seq: 0, pontos: [], aparelho: null }), aqui: true }), 'comecar');
  assert.equal(decidir({ s: s(), aqui: false }), 'recuperar');
  assert.equal(decidir({ s: s(), aqui: false, antes }), 'recuperar');
  assert.equal(decidir({ s: s({ pontos: [] }), aqui: false }), 'esperar');
  assert.equal(decidir({ s: s(), aqui: true }), 'escolher');
  assert.equal(decidir({ s: s(), aqui: true, antes }), 'continuar');
  // o ultimo envio aceito nao saiu daqui, mesmo que o numero daqui tenha subido com tentativas sem rede
  assert.equal(decidir({ s: s({ resumo: 'outro' }), aqui: true, antes: { ...antes, numero: 50 } }), 'escolher');
  assert.equal(decidir({ s: s({ aparelho: 'b' }), aqui: true, antes }), 'escolher');
});
