// Cria uma loja. Uso: node criar-loja.mjs https://endereco-do-servidor joana "Loja da Joana" Joana
// Codigo novo (celular perdido ou codigo que vazou), mesmo link: node criar-loja.mjs https://endereco --nova-chave joana-a1b2c3
// Grava criar-loja.sql (vai para o banco, so com o resumo da chave) e codigo-de-ligacao.txt (vai para o app). Os dois ficam fora do Git.
import { randomBytes, createHash } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
const [, , url, a, b, vendedora] = process.argv, troca = a === '--nova-chave';
if (!/^https:\/\/[^/]+$/.test(url || '') || !b || !(troca ? /^[a-z0-9-]{3,60}$/.test(b) : /^[a-z0-9-]{2,40}$/.test(a || '') && vendedora)) {
  console.error('Uso: node criar-loja.mjs https://endereco joana "Loja da Joana" Joana\n     node criar-loja.mjs https://endereco --nova-chave joana-a1b2c3');
  process.exit(1);
}
const slug = troca ? b : `${a}-${randomBytes(3).toString('hex')}`, chave = randomBytes(32).toString('hex');
const resumo = createHash('sha256').update(chave).digest('hex'), aspas = (t) => `'${t.replaceAll("'", "''")}'`, aqui = (n) => new URL(n, import.meta.url);
// olha os dois antes de gravar: nada fica pela metade
const ja = ['codigo-de-ligacao.txt', 'criar-loja.sql'].filter((n) => existsSync(aqui(n)));
if (ja.length) {
  console.error(`Nada foi feito. Ja existe na pasta servidor: ${ja.join(' e ')}. Se ja usou, apague e rode de novo.`);
  process.exit(1);
}
writeFileSync(aqui('codigo-de-ligacao.txt'), `${url}/#${slug}.${chave}\n`, { flag: 'wx' });
writeFileSync(aqui('criar-loja.sql'), troca ? `UPDATE lojas SET chave_hash = ${aspas(resumo)} WHERE slug = ${aspas(slug)};\n`
  : `INSERT INTO lojas (slug, chave_hash, nome, vendedora) VALUES (${[slug, resumo, b, vendedora].map(aspas).join(', ')});\n`, { flag: 'wx' });
console.log(`${troca ? 'Codigo novo para' : 'Loja criada:'} ${url}/${slug}\nO codigo para o app esta em servidor/codigo-de-ligacao.txt. Nao mande para ninguem.`);
