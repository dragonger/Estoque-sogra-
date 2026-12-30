import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOVIDADES, VERSAO, novasDesde } from '../www/js/novidades.js';

const ler = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('a novidade mais nova e a versao do aplicativo', () => {
  assert.equal(JSON.parse(ler('package.json')).version, VERSAO + '.0');
  assert.equal(/versionName "([^"]+)"/.exec(ler('android/app/build.gradle'))[1], VERSAO);
});
test('mostra so o que ela ainda nao viu', () => {
  const lista = ['1.17', '1.16', '1.9'].map((versao) => ({ versao })), v = (x) => novasDesde(x, lista).map((n) => n.versao);
  assert.deepEqual(v('1.17'), []);
  assert.deepEqual(v('1.16'), ['1.17']);
  assert.deepEqual(v('1.10'), ['1.17', '1.16']); // 1.10 vem depois da 1.9
  assert.deepEqual(v('1.18'), []); // voltou uma versao
  for (const x of [undefined, null, '', 'lixo']) assert.deepEqual(v(x), ['1.17']);
  assert(NOVIDADES.every((n) => n.itens.length && n.itens.every((i) => i.length === 2)));
});
