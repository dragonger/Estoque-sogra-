// Entende frases como "vendi 2 cremes para maos da Avon para a Maria" sem internet e sem IA externa.
// Compara o que foi falado com os produtos e clientes cadastrados. Na duvida, devolve opcoes para perguntar.
import { semAcento, lerDinheiro } from './nucleo.js';

const UNI = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CEM = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500 };
const UNIDADES = new Set(['ml', 'g', 'gr', 'mg', 'kg', 'l', 'litro', 'litros', 'grama', 'gramas', 'mililitros', 'mm', 'cm', 'k', 'quilates', 'fps', 'horas', 'h', 'anos']);
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'o', 'a', 'os', 'as', 'com', 'em', 'no', 'na', 'e', 'para', 'pra', 'pro', 'unidade', 'unidades', 'peca', 'pecas', 'par', 'pares', 'produto', 'produtos', 'marca', 'mais', 'tambem', 'caixa', 'item', 'itens']);
const PARA = new Set(['para', 'pra', 'pro', 'pras', 'pros']);
const SEPARA = new Set(['e', 'mais', ',', 'tambem']);

const INTENCOES = [
  [/\b(devolveu|devolveram)\b/, 'devolucao_cliente'],
  [/\b(devolvi|devolver|devolucao)\b/, 'devolucao'],
  [/\b(perdi|perda|perdeu|quebrou|quebraram|quebrei|venceu|venceram|estragou|estragaram)\b/, 'perda'],
  [/\b(uso proprio|usei|para mim|pra mim)\b/, 'uso'],
  [/\b(vendi|vende|vender|venda|vendeu|vendido|vendidos|comprou|compraram|levou|levaram)\b/, 'venda'],
  [/\b(entrada|entrou|entraram|chegou|chegaram|comprei|recebi|adicionar|adiciona|adicione|acrescentar|acrescenta|colocar|coloca|coloque|cadastrar|cadastra|repor)\b/, 'compra'],
  [/\b(saida|saiu|sairam|tirar|tira|tire|retirar|retira|retire|retirei|tirei|baixa)\b/, 'saida'],
];
const VERBOS = /\b(dar|da|de|fazer|faz|registrar|registra|anota|anotar)\s+(uma\s+)?(entrada|saida|baixa|venda)(\s+(de|em|do|da))?\b|\b(devolveu|devolveram|devolvi|devolver|devolucao|perdi|perda|perdeu|quebrou|quebraram|quebrei|venceu|venceram|estragou|estragaram|uso proprio|usei|(para|pra) mim|vendi|vende|vender|venda|vendeu|vendidos?|entrada|entrou|entraram|chegou|chegaram|comprei|recebi|adicionar?|adicione|acrescentar?|colocar?|coloque|cadastrar?|repor|saida|saiu|sairam|tirar?|tire|retirar?|retire|retirei|tirei|baixa|no estoque|do estoque|ao estoque|eu|hoje|por favor)\b/g;

// Aproxima a escrita do som: "kaiak" e "caiaque" ficam parecidos.
export function som(p) {
  return semAcento(p)
    .replace(/ph/g, 'f').replace(/y/g, 'i').replace(/w/g, 'u').replace(/ch|sh/g, 'x').replace(/c(?=[ei])/g, 's')
    .replace(/qu(?=[ei])/g, 'c').replace(/[kq]/g, 'c').replace(/z/g, 's').replace(/h/g, '')
    .replace(/oes$/, 'ao').replace(/aes$/, 'ao').replace(/eis$/, 'el').replace(/ais$/, 'al').replace(/ns$/, 'm')
    .replace(/(r)es$/, '$1').replace(/s$/, '').replace(/n$/, 'm').replace(/(.)\1+/g, '$1');
}

function distancia(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const at = [i];
    for (let j = 1; j <= b.length; j++)
      at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = at;
  }
  return ant[b.length];
}
export function parecidas(a, b) {
  if (a === b) return 1;
  if (/\d/.test(a) || /\d/.test(b)) return 0; // numero ou e igual ou nao e
  const x = som(a), y = som(b);
  if (x === y) return 0.98;
  const maior = Math.max(x.length, y.length);
  if (Math.min(x.length, y.length) < 3) return 0;
  const s = 1 - distancia(x, y) / maior;
  return s >= 0.7 ? s : 0;
}

const palavrasCruas = (t) => semAcento(t).replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
const palavras = (t) => semAcento(t).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((p) => p && !VAZIAS.has(p));

const melhorPar = (t, lista) => lista.reduce((m, p) => Math.max(m, parecidas(t, p)), 0);

export class Catalogo {
  constructor(produtos, clientes = []) {
    this.produtos = produtos.map((p) => ({
      p, nome: palavras(p.nome), extra: palavras(`${p.marca || ''} ${p.linha || ''} ${p.categoria || ''}`),
      apelidos: (p.apelidos || []).map(palavras).filter((a) => a.length),
    }));
    this.clientes = clientes.map((c) => ({ c, nome: palavras(c.nome) }));
    this.freq = new Map();
    for (const x of this.produtos) for (const t of new Set([...x.nome, ...x.extra])) this.freq.set(t, (this.freq.get(t) || 0) + 1);
    this.memo = new Map();
  }
  peso(t) { return 1 / (1 + Math.log(this.freq.get(t) || 1)); }

  buscarProdutos(texto) {
    const chave = semAcento(texto);
    if (this.memo.has(chave)) return this.memo.get(chave);
    const d = palavras(texto);
    const r = !d.length ? [] : this.produtos.map((x) => {
      const todas = [...x.nome, ...x.extra];
      let soma = 0, pesos = 0;
      for (const t of d) { const w = this.peso(t); pesos += w; soma += w * melhorPar(t, todas); }
      const cobre = soma / pesos;
      const nome = x.nome.length ? x.nome.reduce((s, t) => s + melhorPar(t, d), 0) / x.nome.length : 0;
      let nota = 0.75 * cobre + 0.25 * nome * (cobre > 0 ? 1 : 0);
      for (const a of x.apelidos) {
        const ida = d.reduce((s, t) => s + melhorPar(t, a), 0) / d.length;
        const volta = a.reduce((s, t) => s + melhorPar(t, d), 0) / a.length;
        nota = Math.max(nota, (ida + volta) / 2);
      }
      return { item: x.p, nota };
    }).filter((x) => x.nota >= 0.35).sort((a, b) => b.nota - a.nota);
    this.memo.set(chave, r);
    return r;
  }
  buscarClientes(texto) {
    const d = palavras(texto);
    if (!d.length) return [];
    return this.clientes.map((x) => {
      const ida = d.reduce((s, t) => s + melhorPar(t, x.nome), 0) / d.length;
      const volta = x.nome.length ? x.nome.reduce((s, t) => s + melhorPar(t, d), 0) / x.nome.length : 0;
      return { item: x.c, nota: 0.75 * ida + 0.25 * volta };
    }).filter((x) => x.nota >= 0.55).sort((a, b) => b.nota - a.nota);
  }
}

// Decide sozinho so quando ha um vencedor claro.
export function escolher(lista, minimo = 0.6) {
  if (!lista.length) return { certo: null, opcoes: [] };
  const [a, b] = lista;
  const claro = a.nota >= minimo && (!b || a.nota - b.nota >= 0.12 || (a.nota >= 0.97 && b.nota < 0.97));
  return claro ? { certo: a.item, opcoes: [] } : { certo: null, opcoes: lista.filter((x) => a.nota - x.nota < 0.25).slice(0, 6).map((x) => x.item) };
}

// texto -> [{ t: palavra, n: numero? }]
function fichas(texto) {
  const cru = texto.replace(/,/g, ' , ').replace(/[^a-z0-9,<>]+/g, ' ').split(' ').filter(Boolean);
  const r = [];
  for (let i = 0; i < cru.length; i++) {
    const t = cru[i];
    if (/^\d+$/.test(t)) { r.push({ t, n: Number(t) }); continue; }
    if (t === 'meia' && cru[i + 1] === 'duzia') { r.push({ t: '6', n: 6 }); i++; continue; }
    let n = CEM[t] ?? DEZ[t] ?? UNI[t];
    if (n == null) { r.push({ t }); continue; }
    if (n >= 100 && cru[i + 1] === 'e' && (DEZ[cru[i + 2]] || UNI[cru[i + 2]])) { i += 2; n += DEZ[cru[i]] ?? UNI[cru[i]]; }
    if (n >= 20 && n % 10 === 0 && n % 100 !== 0 && cru[i + 1] === 'e' && UNI[cru[i + 2]] < 10) { i += 2; n += UNI[cru[i]]; }
    r.push({ t, n });
  }
  for (let i = 1; i < r.length; i++)
    if (/^duzias?$/.test(r[i].t) && r[i - 1].n) { r[i - 1].n *= 12; r.splice(i--, 1); }
  return r;
}

const NUM = `(?:\\d+(?:[.,]\\d+)*|(?:${Object.keys({ ...CEM, ...DEZ, ...UNI }).join('|')})(?: e (?:${Object.keys({ ...DEZ, ...UNI }).join('|')}))*)`;
const valorNum = (s) => {
  if (/^\d/.test(s)) return lerDinheiro(s);
  return s.split(' e ').reduce((t, p) => t + (CEM[p] ?? DEZ[p] ?? UNI[p] ?? 0), 0) * 100;
};
// Tira os precos da frase e deixa uma marca <n> no lugar.
function tirarPrecos(texto) {
  const precos = [];
  const marca = (centavos, cada) => { precos.push({ centavos, cada }); return ` <${precos.length - 1}> `; };
  const t = texto
    .replace(new RegExp(`(?:\\b(por|a|de|custando|valor de)\\s+)?(?:r\\$\\s*)(\\d+(?:[.,]\\d+)*)(?:\\s+reais)?(\\s+cada(?: uma?)?)?`, 'g'),
      (_, prep, n, cada) => marca(lerDinheiro(n), !!cada || prep === 'a'))
    .replace(new RegExp(`(?:\\b(por|a|de|custando|valor de)\\s+)?\\b(${NUM}) rea(?:is|l)(?: e (${NUM})(?: centavos)?(?=\\s+cada|\\s*$|\\s*,|\\s+para|\\s+pra))?(\\s+cada(?: uma?)?)?`, 'g'),
      (_, prep, n, cent, cada) => marca(valorNum(n) + (cent ? valorNum(cent) / 100 : 0), !!cada || prep === 'a'))
    .replace(new RegExp(`\\b(por|a)\\s+(${NUM})(\\s+cada(?: uma?)?)`, 'g'), (_, p, n) => marca(valorNum(n), true))
    .replace(new RegExp(`\\bpor\\s+(${NUM})(?=\\s*$|\\s*,|\\s+(?:para|pra|e)\\b)`, 'g'), (_, n) => marca(valorNum(n), false));
  return { t, precos };
}

const limparNome = (fs) => {
  const n = fs.map((f) => f.t);
  while (n.length && ['o', 'a', 'os', 'as', 'cliente', 'minha', 'meu'].includes(n[0])) n.shift();
  return n.join(' ');
};
const maiusculas = (s) => s.replace(/(^|\s)(?!(?:de|da|do|das|dos|e)\s)(\S)/g, (_, e, l) => e + l.toUpperCase());

// Devolve ao nome a escrita original da frase (com acento).
function originalDe(trecho, frase) {
  const orig = frase.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ');
  const alvo = trecho.split(' ');
  const lim = orig.map(semAcento);
  for (let i = 0; i + alvo.length <= lim.length; i++) if (alvo.every((a, k) => a === lim[i + k])) return orig.slice(i, i + alvo.length).join(' ');
  return trecho;
}

function acharCliente(fs, cat) {
  const candidatos = [];
  for (let i = 0; i < fs.length; i++) {
    if (!PARA.has(fs[i].t)) continue;
    let fim = i + 1;
    while (fim < fs.length && fs[fim].n == null && fs[fim].t !== ',' && fs[fim].t[0] !== '<' && !PARA.has(fs[fim].t)) fim++;
    // "... para a Maria e 2 batons"
    while (fim > i + 1 && SEPARA.has(fs[fim - 1].t)) fim--;
    const nome = limparNome(fs.slice(i + 1, fim));
    if (!nome) continue;
    const achados = cat.buscarClientes(nome);
    // "creme para maos": o que vem depois de "para" faz parte do nome de um produto
    let ini = i;
    while (ini > 0 && fs[ini - 1].n == null && fs[ini - 1].t !== ',') ini--;
    const junto = cat.buscarProdutos(fs.slice(ini, fim).map((f) => f.t).join(' '))[0]?.nota || 0;
    const soAntes = cat.buscarProdutos(fs.slice(ini, i).map((f) => f.t).join(' '))[0]?.nota || 0;
    const ehProduto = i > ini && junto >= 0.6 && junto >= soAntes - 0.01;
    candidatos.push({ i, fim, nome, achados, ehProduto, explicito: fs[i + 1]?.t === 'cliente' || fs[i + 2]?.t === 'cliente' });
  }
  const bom = candidatos.filter((c) => c.achados[0]?.nota >= 0.75 || c.explicito).pop()
    || candidatos.filter((c) => !c.ehProduto).pop();
  return bom || null;
}

function dividirItens(fs, cat) {
  // pontos onde um novo item pode comecar
  const cortes = [];
  for (let i = 1; i < fs.length; i++) {
    const sep = SEPARA.has(fs[i - 1].t);
    const quant = fs[i].n != null && !UNIDADES.has(fs[i + 1]?.t) && fs[i - 1]?.t !== 'fps';
    if (sep || (quant && !SEPARA.has(fs[i - 1].t))) cortes.push({ i, forte: fs[i - 1].t === ',' || (sep && quant), quant });
  }
  const usar = cortes.slice(0, 10);
  // "212 VIP": o numero e o comeco do nome, nao a quantidade
  const numeroDoNome = (p) => {
    const m = cat.buscarProdutos(p.map((f) => f.t).join(' '))[0];
    return m?.nota >= 0.8 && palavras(m.item.nome)[0] === p[0].t;
  };
  const ler = (ini, fim) => {
    let p = fs.slice(ini, fim);
    while (p.length && SEPARA.has(p[p.length - 1].t)) p = p.slice(0, -1);
    while (p.length && SEPARA.has(p[0].t)) p = p.slice(1);
    let preco = null;
    p = p.filter((f) => { if (f.t[0] === '<') { preco = Number(f.t.slice(1, -1)); return false; } return true; });
    let qtd = 1, disse = false;
    if (p[0]?.n != null && p.length > 1 && !UNIDADES.has(p[1].t) && !numeroDoNome(p)) { qtd = p[0].n; disse = true; p = p.slice(1); }
    while (p.length && ['de', 'do', 'da', 'o', 'a', 'os', 'as', 'unidades', 'unidade', 'pecas', 'peca'].includes(p[0].t)) p = p.slice(1);
    return { qtd, disse, preco, texto: p.map((f) => f.t).join(' ') };
  };
  let melhor = null;
  for (let m = 0; m < 1 << usar.length; m++) {
    const pts = [0, ...usar.filter((_, k) => m & (1 << k)).map((c) => c.i), fs.length];
    let nota = 0, peso = 0;
    const segs = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const s = ler(pts[k], pts[k + 1]);
      const tam = Math.max(1, palavras(s.texto).length);
      if (!palavras(s.texto).length) { if (s.preco != null && segs.length) segs[segs.length - 1].preco ??= s.preco; else nota -= 1; continue; }
      const achou = cat.buscarProdutos(s.texto)[0]?.nota || 0;
      nota += tam * Math.max(achou, s.disse ? 0.3 : 0.15);
      peso += tam;
      segs.push(s);
    }
    if (!segs.length) continue;
    const fortes = usar.filter((c, k) => c.forte && m & (1 << k)).length;
    const total = nota / peso - 0.03 * (segs.length - 1) + 0.05 * fortes;
    if (!melhor || total > melhor.total) melhor = { total, segs };
  }
  return melhor?.segs || [];
}

/**
 * @returns {{ tipo: 'entrada'|'saida'|null, motivo: string|null, cliente: null|{certo,opcoes,nome},
 *   itens: Array<{ qtd, valor: number|null, produto: object|null, opcoes: object[], nome: string }> }}
 */
export function entender(frase, produtos, clientes = []) {
  const cat = new Catalogo(produtos, clientes);
  let t = semAcento(frase).replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
    .replace(/[;:!?]|\.(?!\d)/g, ' , ').replace(/(\d)(ml|gr?|mg|kg|fps)\b/g, '$1 $2').replace(/\s+/g, ' ').trim();
  t = t.replace(/(\d)\.(\d)/g, '$1.$2');

  // "separa um creme para a Maria" e pedido para guardar, nao venda
  const pedeGuardar = t.match(/^[\s,]*(?:(?:oi|por favor)[\s,]+)*(?:separa|separar|separe|reserva|reservar|reserve|guarda|guardar|guarde)\b(?!-)/);
  // menos quando e o nome do produto: "guarda joias", "reserva especial"
  const inicio = pedeGuardar && palavrasCruas(t.slice(pedeGuardar[0].match(/[a-z]+$/).index)).slice(0, 2).join(' ');
  const antesDeGuardar = inicio && produtos.some((p) => [p.nome, p.apelido].some((n) => n && `${palavrasCruas(n).join(' ')} `.startsWith(`${inicio} `) && inicio.includes(' '))) ? null : pedeGuardar;
  if (antesDeGuardar) t = t.slice(antesDeGuardar[0].length).trim();

  let motivo = antesDeGuardar ? 'venda' : INTENCOES.find(([re]) => re.test(t))?.[1] || null;
  const { t: semPreco, precos } = tirarPrecos(t);
  t = semPreco;

  // "a Maria comprou 2 cremes"
  let cliente = null;
  const quem = t.match(/^\s*([a-z ]+?)\s+(comprou|compraram|levou|levaram|devolveu|devolveram)\b/);
  if (quem) {
    const nome = limparNome(quem[1].split(' ').map((x) => ({ t: x })));
    if (nome) { cliente = { nome, achados: cat.buscarClientes(nome) }; t = t.slice(quem[0].length); }
  }
  t = t.replace(/\b(comprou|compraram|levou|levaram)\b/g, ' ').replace(VERBOS, ' ').replace(/\s+/g, ' ').trim();

  let fs = fichas(t);
  if (!cliente) {
    const c = acharCliente(fs, cat);
    if (c && motivo !== 'compra') { cliente = c; fs = [...fs.slice(0, c.i), { t: ',' }, ...fs.slice(c.fim)]; }
  }
  while (fs.length && fs[0].t === ',') fs.shift();
  while (fs.length && fs[fs.length - 1].t === ',') fs.pop();

  const itens = dividirItens(fs, cat).map((s) => {
    const { certo, opcoes } = escolher(cat.buscarProdutos(s.texto));
    const p = s.preco != null ? precos[s.preco] : null;
    const valor = p ? (p.cada ? p.centavos : Math.round(p.centavos / s.qtd)) : null;
    const nome = originalDe(s.texto, frase);
    return { qtd: Math.max(1, s.qtd), valor, produto: certo, opcoes, nome: nome.charAt(0).toUpperCase() + nome.slice(1) };
  });

  let cli = null;
  if (cliente) {
    const e = escolher(cliente.achados, 0.7);
    cli = { ...e, nome: maiusculas(originalDe(cliente.nome, frase)) };
  }
  if (!motivo && cli) motivo = 'venda';
  if (motivo === 'saida') motivo = 'venda';
  const tipo = !motivo ? null : ['compra', 'devolucao_cliente'].includes(motivo) ? 'entrada' : 'saida';
  return { tipo, motivo, cliente: cli, itens, ...(antesDeGuardar ? { guardar: true } : {}) };
}
