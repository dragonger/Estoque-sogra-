// Junta os seis modelos em android/app/src/modelos/assets/public, para compilar com: gradlew assembleModelos
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const de = fileURLToPath(new URL('.', import.meta.url)), para = de + '../android/app/src/modelos/assets/public/';
rmSync(para, { recursive: true, force: true });
mkdirSync(para, { recursive: true });
for (const n of ['index.html', 'seletor.js', 'dados.js', 'miniaturas', 'fontes', 'atual', 'atual-1.html', 'atual-2.html', 'atual-3.html',
  'vitrine.html', 'vitrine', 'caderneta.html', 'caderneta', 'rotulo.html', 'rotulo']) cpSync(de + n, para + n, { recursive: true });
console.log('modelos copiados');
