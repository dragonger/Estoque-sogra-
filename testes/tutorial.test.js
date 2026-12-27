import test from 'node:test';
import assert from 'node:assert/strict';
import { MAXIMO, ROTEIRO } from '../www/js/roteiro.js';
import { lerEstado, passosDe } from '../www/js/tutorial.js';

const todos = Object.entries(ROTEIRO).flatMap(([t, l]) => l.map((p) => [t, ...p]));

test('ids nao se repetem na mesma tela e os textos sao curtos', () => {
  for (const [t, l] of Object.entries(ROTEIRO)) assert.equal(new Set(l.map((p) => p[0])).size, l.length, t);
  for (const [t, id, alvo, titulo, texto] of todos) {
    assert(alvo.length && titulo.length <= 32, `${t}.${id}: titulo com ${titulo.length}`);
    assert(texto.length <= 145, `${t}.${id}: texto com ${texto.length}`);
    assert(!/—|\.\.\./.test(titulo + texto), `${t}.${id}`);
  }
});

test('estado estragado comeca do zero, sem perder o que da para ler', () => {
  for (const x of [null, '', '{', '5', 'null', '{"auto":"sim","vistos":3}']) assert.deepEqual(lerEstado(x), { auto: null, vistos: [] });
  assert.deepEqual(lerEstado('{"auto":false,"vistos":["a.b",2]}'), { auto: false, vistos: ['a.b'] });
});

test('so entra passo com alvo na tela, que ela ainda nao viu, no maximo sete', () => {
  assert.deepEqual(passosDe('nada', [], () => true), []);
  assert.deepEqual(passosDe('constructor', [], () => true), []);
  assert.deepEqual(passosDe('tipos', [], (s) => s.startsWith('#base')).map((p) => p.id), ['tipos.criar']);
  assert.deepEqual(passosDe('tipos', ['tipos.criar'], () => true).map((p) => p.id), ['tipos.seu']);
  assert.equal(passosDe('pedido', [], () => true).length, MAXIMO);
  const vender = (naSacola) => passosDe('inicio', [], (s) => s !== '#res [data-ir=novo]' && (naSacola || s !== '.sacola-bar')).map((p) => p.id);
  assert(vender(false).includes('inicio.avisos') && !vender(true).includes('inicio.avisos') && vender(true).includes('inicio.sacola'));
});
