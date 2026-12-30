// QR Code (ISO 18004) para o copia e cola do Pix: modo byte, correcao M, versoes 1 a 15 (ate 412 bytes).
// Blocos e bytes de correcao por versao, nivel M
const BLOCOS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
const CORRECAO = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];

function modulosDeDados(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const cabem = (v) => Math.floor(modulosDeDados(v) / 8) - CORRECAO[v - 1] * BLOCOS[v - 1];

/* ---------- Reed-Solomon no corpo GF(256), polinomio 0x11D ---------- */
const vezes = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11d); r ^= ((b >>> i) & 1) * a; } return r; };
function gerador(grau) {
  const g = new Array(grau).fill(0);
  g[grau - 1] = 1;
  for (let i = 0, raiz = 1; i < grau; i++, raiz = vezes(raiz, 2)) for (let j = 0; j < grau; j++) { g[j] = vezes(g[j], raiz); if (j + 1 < grau) g[j] ^= g[j + 1]; }
  return g;
}
function resto(dados, g) {
  const r = g.map(() => 0);
  for (const b of dados) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= vezes(c, f); }); }
  return r;
}

/** Os bytes que vao para o desenho: dados e correcao, intercalados por bloco. */
function palavras(bytes, v) {
  const bits = [], por = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, total = cabem(v);
  por(4, 4); por(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) por(b, 8);
  por(0, Math.min(4, total * 8 - bits.length));
  por(0, (8 - (bits.length % 8)) % 8);
  const dados = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let k = 0; dados.length < total; k++) dados.push(k % 2 ? 0x11 : 0xec);

  const n = BLOCOS[v - 1], ecc = CORRECAO[v - 1], todos = Math.floor(modulosDeDados(v) / 8), curtos = n - (todos % n), tam = Math.floor(todos / n) - ecc, g = gerador(ecc);
  const blocos = [];
  for (let i = 0, k = 0; i < n; i++) { const d = dados.slice(k, k += tam + (i < curtos ? 0 : 1)); blocos.push({ d, e: resto(d, g) }); }
  const saida = [];
  for (let i = 0; i <= tam; i++) for (const b of blocos) if (i < b.d.length) saida.push(b.d[i]);
  for (let i = 0; i < ecc; i++) for (const b of blocos) saida.push(b.e[i]);
  return saida;
}

const MASCARAS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

/** Nota do desenho: quanto menor, mais facil de ler. */
function penalidade(m) {
  const n = m.length;
  let p = 0, pretos = 0;
  for (const linhas of [m, m[0].map((_, x) => m.map((l) => l[x]))]) for (const l of linhas) {
    const s = l.join('');
    for (const r of s.match(/0{5,}|1{5,}/g) || []) p += r.length - 2;
    const margem = `0000${s}0000`;
    for (let i = 0; i + 11 <= margem.length; i++) { const t = margem.slice(i, i + 11); if (t === '00001011101' || t === '10111010000') p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    pretos += m[y][x];
    if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs(pretos * 20 - n * n * 10) / (n * n)) * 10;
}

/** Devolve as linhas de modulos (1 = preto), sem a margem. */
export function qr(texto) {
  const bytes = new TextEncoder().encode(texto);
  let v = 1;
  while (v <= 15 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > cabem(v) * 8) v++;
  if (v > 15) throw new Error('texto grande demais para o QR');
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => new Array(n).fill(0)), fixo = Array.from({ length: n }, () => new Array(n).fill(false));
  const por = (x, y, preto) => { m[y][x] = preto ? 1 : 0; fixo[y][x] = true; };

  for (let i = 0; i < n; i++) { por(6, i, i % 2 === 0); por(i, 6, i % 2 === 0); }
  // os tres olhos, com a faixa branca em volta
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
    if (x >= 0 && x < n && y >= 0 && y < n) por(x, y, d !== 2 && d !== 4);
  }
  if (v > 1) {
    const q = Math.floor(v / 7) + 2, passo = Math.floor((v * 8 + q * 3 + 5) / (q * 4 - 4)) * 2, pos = [6];
    for (let p = n - 7; pos.length < q; p -= passo) pos.splice(1, 0, p);
    for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) {
      if ((!i && !j) || (!i && j === q - 1) || (i === q - 1 && !j)) continue; // em cima dos olhos nao vai
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) por(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  const formato = (mascara) => {
    let r = mascara; // nivel M = bits 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((mascara << 10) | r) ^ 0x5412, bit = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) por(8, i, bit(i));
    por(8, 7, bit(6)); por(8, 8, bit(7)); por(7, 8, bit(8));
    for (let i = 9; i < 15; i++) por(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) por(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) por(8, n - 15 + i, bit(i));
    por(8, n - 8, 1);
  };
  formato(0); // reserva o lugar antes dos dados
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3); por(a, c, (b >>> i) & 1); por(c, a, (b >>> i) & 1); }
  }
  // dados em zigue-zague, de duas em duas colunas, de baixo para cima e de volta
  const dados = palavras(bytes, v);
  let i = 0;
  for (let direita = n - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita = 5;
    const sobe = ((direita + 1) & 2) === 0;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = direita - j, y = sobe ? n - 1 - k : k;
      if (!fixo[y][x] && i < dados.length * 8) { m[y][x] = (dados[i >>> 3] >>> (7 - (i & 7))) & 1; i++; }
    }
  }
  const virar = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && !MASCARAS[k](x, y)) m[y][x] ^= 1; };
  let melhor = 0, nota = Infinity;
  for (let k = 0; k < 8; k++) {
    virar(k); formato(k);
    const p = penalidade(m);
    if (p < nota) { nota = p; melhor = k; }
    virar(k); // desfaz
  }
  virar(melhor); formato(melhor);
  return m;
}

/** SVG preto no branco, com a margem de 4 modulos que o leitor precisa. */
export function qrSvg(texto, rotulo) {
  const m = qr(texto), n = m.length + 8;
  const d = m.map((l, y) => l.join('').replace(/1+/g, (r) => `[${r.length}]`).match(/\[\d+\]|0/g).reduce((s, t) => {
    if (t === '0') s.x++;
    else { const w = Number(t.slice(1, -1)); s.d += `M${s.x + 4} ${y + 4}h${w}v1h-${w}z`; s.x += w; }
    return s;
  }, { x: 0, d: '' }).d).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
