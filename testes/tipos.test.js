import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../www/js/tipos.js';

const P = (id, categoria, extra = {}) => ({ id, categoria, ...extra });
const iguais = (chave, ...textos) => { for (const t of textos) assert.equal(chave(t), chave(textos[0]), `${t} = ${textos[0]}`); };
const diferentes = (chave, a, b) => assert.notEqual(chave(a), chave(b), `${a} != ${b}`);

test('tipos padrao tem chaves proprias', () => {
  assert.deepEqual(T.TIPOS_PADRAO, ['Joias', 'Semijoias', 'Perfumes', 'Cremes', 'Maquiagem']);
  assert.equal(new Set(T.TIPOS_PADRAO.map(T.chaveTipo)).size, 5);
});

test('avisoPadrao: peca unica nao avisa, salvo o que se recompra', () => {
  for (const categoria of ['Joias', 'semi joias', 'Bolsas', '']) assert.equal(T.avisoPadrao(1, { categoria, nome: 'Anel' }), 0, categoria);
  for (const categoria of ['Cremes', 'creme', 'Perfumes', 'MAQUIAGEM']) assert.equal(T.avisoPadrao(1, { categoria, nome: 'X' }), 1, categoria);
  assert.equal(T.avisoPadrao(1, { categoria: '', nome: 'Perfume da Joana' }), 1);
  assert.equal(T.avisoPadrao(1, { categoria: 'Joias', nome: 'Colar com perfume' }), 0);
  assert.equal(T.avisoPadrao(1, { categoria: 'Bolsas', nome: 'Bolsa creme' }), 0);
  for (const categoria of ['Esmaltes', 'Sabonetes', 'Hidratantes', 'Cremes de corpo']) assert.equal(T.avisoPadrao(1, { categoria, nome: 'Vermelho 12' }), 1, categoria);
  for (const q of [0, 2, 9]) assert.equal(T.avisoPadrao(q, { categoria: 'Joias', nome: 'Anel' }), 1, String(q));
});

test('chaveTipo: maiuscula, acento, espaco, hifen e plural', () => {
  const casos = [
    ['Cremes', 'creme', ' CREME ', 'Crême'], ['batons', 'Batom', 'BATONS'], ['anéis', 'Anel', 'aneis'], ['colares', 'Colar'],
    ['Semijoias', 'semi joias', 'Semi-Joias', 'semi  jóia'], ['alianças', 'Aliança', 'alianca'], ['loções', 'loção', 'Locoes'],
    ['Kits', 'Kit', 'KIT'], ['Gel', 'Géis', 'geis'], ['flores', 'flor'], ['árvores', 'árvore'], ['cores', 'cor'],
    ['pincéis', 'pincel'], ['metais', 'metal'], ['lençóis', 'lençol'], ['pães', 'pão'], ['mães', 'mãe'], ['pulseiras', 'Pulseira'],
    ['sabonetes', 'sabonete'], ['Cremes para mãos', 'creme para mão'], ['Strass', 'strass'], ['Lápis', 'lapis'],
  ];
  for (const c of casos) iguais(T.chaveTipo, ...c);
});

test('chaveTipo: nao junta o que e diferente', () => {
  const casos = [
    ['Joias', 'Semijoias'], ['Anel', 'Anis'], ['Anéis', 'Anis'], ['Óleo', 'Olé'], ['Óleos', 'Olé'], ['Lápis', 'Lapa'],
    ['Kits', 'Kit de unha'], ['Mãe', 'Mão'], ['Pó', 'Pós'], ['Creme', 'Crime'], ['Colar', 'Cola'], ['Base', 'Bas'],
    ['Perfume', 'Perfumaria'], ['🎀', '💄'],
  ];
  for (const [a, b] of casos) diferentes(T.chaveTipo, a, b);
});

test('palavra muito curta fica como esta', () => {
  for (const t of ['as', 'gas', 'pos', 'gel', 'cor']) assert.equal(T.chaveTipo(t), t);
});

test('entradas vazias', () => {
  for (const v of ['', '   ', undefined, null]) {
    assert.equal(T.chaveTipo(v), '');
    assert.equal(T.chaveMarca(v), '');
    assert.equal(T.acharTipo(v, ['Cremes']), '');
  }
  assert.equal(T.acharTipo('Velas', undefined), 'Velas');
  assert.deepEqual(T.tiposRepetidos([]), []);
  assert.deepEqual(T.tiposRepetidos([P('a', ''), P('b', undefined), P('c', '  ')]), []);
});

test('chaveMarca: ignora grafia, mas nao o plural', () => {
  iguais(T.chaveMarca, 'O Boticário', 'o boticario', 'O-BOTICARIO', 'O  Boticário.');
  iguais(T.chaveMarca, "L'Oréal", 'loreal', 'L’Oreal');
  diferentes(T.chaveMarca, 'Natura', 'Naturas');
  diferentes(T.chaveMarca, 'Anel', 'Anéis');
});

test('acharTipo: padrao, depois o existente, depois o digitado', () => {
  assert.equal(T.acharTipo('creme', ['creme', 'creme']), 'Cremes');
  assert.equal(T.acharTipo('semi joia', []), 'Semijoias');
  assert.equal(T.acharTipo('colar', ['Colares']), 'Colares');
  assert.equal(T.acharTipo('vela', ['Vela', 'Velas', 'Velas']), 'Velas');
  assert.equal(T.acharTipo('  Porta   retrato ', ['Velas']), 'Porta retrato');
});

test('achar e idempotente', () => {
  const ex = ['Colares', 'colar', 'Velas'];
  for (const t of ['creme', 'colar', 'vela', 'Lápis', 'Outra coisa']) {
    const um = T.acharTipo(t, ex);
    assert.equal(T.acharTipo(um, ex), um);
  }
});

test('tiposRepetidos: destino, contagem, ordem e separados', () => {
  const ps = [
    P('a', 'creme'), P('b', 'creme'), P('c', 'Creme'),
    P('d', 'colar'), P('e', 'Colares'), P('f', 'Colares'), P('g', 'Colares'),
    P('h', 'Velas'), P('i', 'Velas'), P('j', 'Joias'),
  ];
  assert.deepEqual(T.tiposRepetidos(ps), [
    { chave: 'colar', destino: 'Colares', nomes: ['Colares', 'colar'], quantos: 4 },
    { chave: 'creme', destino: 'Cremes', nomes: ['creme', 'Creme'], quantos: 3 },
  ]);
  assert.deepEqual(T.tiposRepetidos(ps, ['colar']).map((g) => g.chave), ['creme']);
  assert.equal(T.tiposRepetidos([P('a', 'Velas'), P('b', 'Vela')])[0].destino, 'Vela');
});

test('juntar e desfazer sem mutar a entrada', () => {
  const ps = [P('a', 'creme', { preco: 10 }), P('b', 'Cremes'), P('c', 'Creme'), P('d', 'Joias')];
  const copia = structuredClone(ps);
  const [g] = T.tiposRepetidos(ps);
  const mudados = T.juntarTipos(ps, g);
  assert.deepEqual(mudados, [P('a', 'Cremes', { preco: 10 }), P('c', 'Cremes')]);
  assert.deepEqual(ps, copia);
  assert.notEqual(mudados[0], ps[0]);

  const atuais = new Map(ps.map((p) => [p.id, p]));
  for (const p of mudados) atuais.set(p.id, p);
  assert.deepEqual(T.juntarTipos([...atuais.values()], g), []);
  assert.deepEqual(T.tiposRepetidos([...atuais.values()]), []);

  atuais.set('a', { ...atuais.get('a'), preco: 99 });
  atuais.delete('c');
  const antes = [{ id: 'a', categoria: 'creme' }, { id: 'c', categoria: 'Creme' }];
  assert.deepEqual(T.desfazerJuncao(antes, atuais), [P('a', 'creme', { preco: 99 })]);
  assert.equal(atuais.get('a').categoria, 'Cremes');
});

test('todos os tipos: do app, dos produtos e os criados sem produto, sem repetir', () => {
  assert.deepEqual(T.todosTipos([P('a', 'Velas'), P('b', 'Cremes'), P('c', '')], ['Bolsas', 'vela', 'bolsa', 'creme', ' ']), [...T.TIPOS_PADRAO, 'Bolsas', 'Velas']);
  assert.deepEqual(T.todosTipos([]), T.TIPOS_PADRAO);
});

test('conferir tipo novo', () => {
  const tem = [...T.TIPOS_PADRAO, 'Bolsas'];
  assert.deepEqual(T.conferirTipo('  velas   finas ', tem), { nome: 'Velas finas' });
  assert.deepEqual(T.conferirTipo('óleos', tem), { nome: 'Óleos' });
  assert.deepEqual(T.conferirTipo('bolsa', tem), { igual: 'Bolsas' });
  assert.deepEqual(T.conferirTipo('CREME', []), { igual: 'Cremes' });
  assert.match(T.conferirTipo('  ', tem).erro, /Escreva/);
  assert.match(T.conferirTipo('kit', tem).erro, /Kits/);
  assert.equal(T.conferirTipo('a'.repeat(90), tem).nome.length, T.MAX_TIPO);
});

test('renomear muda so os produtos do tipo, em copias', () => {
  const ps = [P('a', 'Bolsas', { preco: 5 }), P('b', 'Cremes')];
  assert.deepEqual(T.renomearTipo(ps, 'Bolsas', 'Bolsas de festa'), [P('a', 'Bolsas de festa', { preco: 5 })]);
  assert.equal(ps[0].categoria, 'Bolsas');
});
