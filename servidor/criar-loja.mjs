// Cria uma loja. Uso: node criar-loja.mjs https://endereco-do-servidor joana "Loja da Joana" Joana
// Grava criar-loja.sql (vai para o banco, so com o resumo da chave) e codigo-de-ligacao.txt (vai para o app). Os dois ficam fora do Git.
import { randomBytes, createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const [, , url, apelido, nome, vendedora] = process.argv;
if (!/^https:\/\/[^/]+$/.test(url || '') || !/^[a-z0-9-]{2,40}$/.test(apelido || '') || !nome || !vendedora) {
  console.error('Uso: node criar-loja.mjs https://endereco joana "Loja da Joana" Joana');
  process.exit(1);
}
const slug = `${apelido}-${randomBytes(3).toString('hex')}`, chave = randomBytes(32).toString('hex'), aspas = (t) => `'${t.replaceAll("'", "''")}'`;
const aqui = (n) => new URL(n, import.meta.url);
writeFileSync(aqui('criar-loja.sql'), `INSERT INTO lojas (slug, chave_hash, nome, vendedora) VALUES (${[slug, createHash('sha256').update(chave).digest('hex'), nome, vendedora].map(aspas).join(', ')});\n`, { flag: 'wx' });
writeFileSync(aqui('codigo-de-ligacao.txt'), `${url}/#${slug}.${chave}\n`, { flag: 'wx' });
console.log(`Loja criada: ${url}/${slug}\nO codigo para o app esta em servidor/codigo-de-ligacao.txt. Nao mande para ninguem.`);
