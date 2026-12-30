// Cria a area de backup de uma pessoa, ou troca a chave de uma que ja existe (os dados ficam).
// Uso: node criar-backup.mjs https://endereco joana "Joana"
//      node criar-backup.mjs https://endereco --nova-chave joana-a1b2c3
// Grava criar-backup.sql (vai para o banco, so com o resumo da chave) e codigo-do-backup.txt (vai para o app). Os dois ficam fora do Git.
import { randomBytes, createHash } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
const [, , url, a, b] = process.argv, troca = a === '--nova-chave';
if (!/^https:\/\/[^/]+$/.test(url || '') || !b || !(troca ? /^[a-z0-9-]{3,60}$/.test(b) : /^[a-z0-9-]{2,40}$/.test(a))) {
  console.error('Uso: node criar-backup.mjs https://endereco joana "Joana"\n     node criar-backup.mjs https://endereco --nova-chave joana-a1b2c3');
  process.exit(1);
}
const id = troca ? b : `${a}-${randomBytes(3).toString('hex')}`, chave = randomBytes(32).toString('hex');
const resumo = createHash('sha256').update(chave).digest('hex'), aspas = (t) => `'${t.replaceAll("'", "''")}'`, aqui = (n) => new URL(n, import.meta.url);
// olha os dois antes de gravar: nada fica pela metade
const ja = ['codigo-do-backup.txt', 'criar-backup.sql'].filter((n) => existsSync(aqui(n)));
if (ja.length) {
  console.error(`Nada foi feito. Ja existe na pasta servidor-backup: ${ja.join(' e ')}. Se ja usou, apague e rode de novo.`);
  process.exit(1);
}
writeFileSync(aqui('codigo-do-backup.txt'), `${url}/#${id}.${chave}\n`, { flag: 'wx' });
writeFileSync(aqui('criar-backup.sql'), troca ? `UPDATE copias SET chave_hash = ${aspas(resumo)} WHERE id = ${aspas(id)};\n`
  : `INSERT INTO copias (id, chave_hash, nome) VALUES (${[id, resumo, b].map(aspas).join(', ')});\n`, { flag: 'wx' });
console.log(`Pronto: ${id}\nO codigo para o app esta em servidor-backup/codigo-do-backup.txt. Nao mande para ninguem.`);
