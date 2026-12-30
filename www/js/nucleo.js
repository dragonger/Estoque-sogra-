// Regras do estoque. Sem tela e sem banco: tudo aqui e testado em testes/nucleo.test.js.

export const MOTIVOS = {
  venda: { tipo: 'saida', nome: 'Venda' },
  uso: { tipo: 'saida', nome: 'Uso próprio' },
  perda: { tipo: 'saida', nome: 'Perda ou quebra' },
  devolucao: { tipo: 'saida', nome: 'Devolução ao fornecedor' },
  compra: { tipo: 'entrada', nome: 'Compra ou reposição' },
  devolucao_cliente: { tipo: 'entrada', nome: 'Devolução de cliente' },
  cadastro: { tipo: 'entrada', nome: 'Estoque inicial', interno: true },
  ajuste_mais: { tipo: 'entrada', nome: 'Acerto de contagem', interno: true },
  ajuste_menos: { tipo: 'saida', nome: 'Acerto de contagem', interno: true },
};

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const semAcento = (t) =>
  String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// O mesmo produto pode ser lido como UPC-A (12 digitos) ou EAN-13 com zero na frente.
export function normalizarCodigo(c) {
  const s = String(c ?? '').trim();
  return /^\d{12}$/.test(s) ? '0' + s : s;
}

// ---- dinheiro (sempre em centavos) ----
export function lerDinheiro(texto) {
  let s = String(texto ?? '').replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
export const dinheiro = (c) =>
  (c < 0 ? '-' : '') + 'R$ ' + (Math.abs(c || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dinheiroCampo = (c) => (c == null ? '' : (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
/** Como no aplicativo do banco: so os numeros contam e os dois ultimos sao os centavos. Apagar tudo deixa vazio. */
export function digitarDinheiro(texto, apagando) {
  const n = String(texto ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
  return !n || (apagando && n === '0') ? '' : dinheiroCampo(Number(n));
}

// ---- validade: gravada 'AAAA-MM', escrita e mostrada MM/AA ----
export function digitarValidade(texto, apagando) {
  let n = String(texto ?? '').replace(/\D/g, '');
  if (/^[2-9]/.test(n)) n = '0' + n; // 3 so pode ser marco
  // ano inteiro: 01/202 espera o ultimo numero, e 01/2028 vira 01/28
  if (n.length < 5 || n.slice(2, 4) !== '20') n = n.slice(0, 4);
  else if (n.length > 5) n = n.slice(0, 2) + n.slice(4, 6);
  return n.length > 2 || (n.length === 2 && !apagando) ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
}
/** 'AAAA-MM', null se vazio, ou undefined se nao e um mes e ano. */
export function lerValidade(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  const m = /^(0[1-9]|1[0-2])\/(\d\d)$/.exec(t);
  return m ? `20${m[2]}-${m[1]}` : undefined;
}
export const validadeCampo = (v) => (v ? `${v.slice(5, 7)}/${v.slice(2, 4)}` : '');

// ---- lotes: [{ validade: 'AAAA-MM' | null, qtd, custo?, data? }] ----
// custo: centavos daquela compra; sem ele (estoque antigo ou nao informado) vale o p.custo. data: entrada (ISO); sem ela, e o mais antigo.
export const estoque = (p) => (p.lotes || []).reduce((s, l) => s + l.qtd, 0);

// ordem de saida: vence antes e, no mesmo mes, entrou antes
const ordemLote = (a, b) => (a.validade || '9999').localeCompare(b.validade || '9999') || (a.data || '').localeCompare(b.data || '');
const novoLote = ({ validade, qtd, custo, data }) => ({ validade: validade || null, qtd, ...(custo != null ? { custo } : {}), ...(data ? { data } : {}) });

/** Centavos por unidade, ou null se ninguem sabe. */
export const custoLote = (l, p) => l.custo ?? p?.custo ?? null;
export const lotesEmOrdem = (p) => (p.lotes || []).filter((l) => l.qtd > 0).sort(ordemLote);
const somaCustos = (lotes, p) => lotes.reduce((s, l) => { const c = custoLote(l, p); return s == null || c == null ? null : s + c * l.qtd; }, 0);
/** Quanto custou tudo o que esta no estoque do produto, ou null se falta o custo de alguma parte. */
export const custoEstoque = (p) => somaCustos(p.lotes || [], p);

// o que nao tinha custo proprio ganha o do produto, antes que o do produto mude
const fixar = (lotes, custo) => (custo == null ? lotes : lotes.map((l) => (l.custo == null ? { ...l, custo } : l)));

/** Junta so o que e da mesma entrada: mesma validade, mesma data (ou as duas sem) e mesmo custo. custo: o do produto. */
export function somarLotes(lotes, novos, custo = null) {
  const r = [];
  for (const l of [...lotes, ...novos].filter((l) => l.qtd > 0).map(novoLote).sort(ordemLote)) {
    const a = r.at(-1);
    if (!a || a.validade !== l.validade || a.data !== l.data || (a.custo ?? custo) !== (l.custo ?? custo)) { r.push(l); continue; }
    a.qtd += l.qtd;
    if (l.custo == null) delete a.custo;
  }
  return r;
}

// Tira primeiro do que vence antes. Devolve tambem o que saiu (com custo e data), para a conta e para desfazer.
export function tirarLotes(lotes, qtd, custo = null) {
  const r = lotes.map((l) => ({ ...l })).sort(ordemLote);
  const tirados = [];
  let falta = qtd;
  for (const l of r) {
    if (!falta) break;
    const n = Math.min(l.qtd, falta);
    if (!n) continue;
    l.qtd -= n;
    falta -= n;
    tirados.push({ validade: l.validade || null, qtd: n, custo: l.custo ?? custo ?? null, data: l.data ?? null });
  }
  if (falta) throw new Error('estoque insuficiente');
  return { lotes: r.filter((l) => l.qtd > 0), tirados };
}

/** Total em centavos do que um item de operacao custou, ou null se alguma parte nao tem custo conhecido. */
export function custoDoItem(i, produto) {
  // gravado antes da 1.16: o lote nao tem custo, vale o do item (ou o do produto de hoje)
  if (!i.lotes?.length || i.lotes.some((l) => l.custo === undefined)) {
    const c = i.custo ?? produto?.custo ?? null;
    return c == null ? null : c * i.qtd;
  }
  return somaCustos(i.lotes, produto);
}
// por unidade, so para mostrar e para versoes antigas
function custoUnitario(lotes) {
  if (lotes.every((l) => l.custo === lotes[0].custo)) return lotes[0].custo;
  const total = somaCustos(lotes);
  return total == null ? null : Math.round(total / lotes.reduce((s, l) => s + l.qtd, 0));
}

// p.custoDe: id da compra que definiu p.custo. Mexendo a mao, ninguem mais e dono
function comDono(p, custo, dono) {
  const r = { ...p, custo };
  if (dono) r.custoDe = dono; else delete r.custoDe;
  return r;
}

/** "Editar produto": muda o custo do produto e so dos lotes que custavam o mesmo que ele. */
export function mudarCusto(p, novo) {
  const antes = p.custo ?? null;
  const lotes = (p.lotes || []).map((l) => (l.custo != null && l.custo === antes ? { ...l, custo: novo } : l));
  return { ...comDono(p, novo, novo === antes ? p.custoDe : null), lotes: somarLotes(lotes, [], novo) };
}

const datasDe = (itens) => itens.flatMap((i) => (i.lotes || []).map((l) => l.data)).filter(Boolean);

// a compra mais nova deste produto, pela data dos lotes (que nunca volta, mesmo se o relogio voltar)
function ultimaCompra(operacoes, id) {
  return operacoes.filter((o) => o.motivo === 'compra' && !o.desfeita).map((o) => {
    const itens = o.itens.filter((i) => i.produtoId === id && i.valor != null), datas = datasDe(itens);
    return { itens, datas, quando: datas.sort().at(-1) || o.data };
  }).filter((x) => x.itens.length).sort((a, b) => b.quando.localeCompare(a.quando))[0];
}

/**
 * Corrige quanto custou o lote da posicao k (na ordem de saida). Se e o da ultima compra, o produto acompanha.
 * visto: { custo, validade, data, qtd } da linha que ela tocou; se ja nao e a mesma, nada muda.
 */
export function corrigirCompra(p, k, novo, operacoes = [], visto = null) {
  const ordem = lotesEmOrdem(p), alvo = ordem[k];
  if (!alvo) throw new Error('Essa compra não está mais no estoque.');
  if (visto && (custoLote(alvo, p) !== visto.custo || (alvo.validade || null) !== (visto.validade || null) || (alvo.data || null) !== (visto.data || null) || alvo.qtd !== visto.qtd))
    throw new Error('O estoque mudou enquanto você corrigia. Nada foi salvo. Toque de novo na linha.');
  const antes = p.custo ?? null, u = ultimaCompra(operacoes, p.id);
  // compra gravada antes da 1.16 nao tem data no lote: vale o estoque sem data do mesmo mes
  const daUltima = !u || (u.datas.length ? u.datas.includes(alvo.data)
    : !alvo.data && u.itens.some((i) => i.lotes.some((l) => (l.validade || null) === (alvo.validade || null))));
  const custo = custoLote(alvo, p) === antes && daUltima ? novo : antes;
  const lotes = ordem.map((l, n) => (n === k ? { ...l, custo: novo } : custo !== antes && l.custo == null && antes != null ? { ...l, custo: antes } : l));
  return { ...comDono(p, custo, custo === antes ? p.custoDe : null), lotes: somarLotes(lotes, [], custo) };
}

/** De que entrada veio o lote: { motivo, data } (a data do celular), ou null se nao da para saber. */
export function origemDoLote(l, operacoes) {
  const o = l.data && operacoes.find((x) => x.tipo === 'entrada' && x.itens.some((i) => i.lotes?.some((y) => y.data === l.data)));
  return o ? { motivo: o.motivo, data: o.data } : null;
}

export const faltas = (itens, produtoPorId) => {
  const total = new Map();
  for (const i of itens) total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
  return [...total].map(([id, qtd]) => ({ produto: produtoPorId(id), qtd }))
    .filter((f) => estoque(f.produto) < f.qtd)
    .map((f) => ({ ...f, tem: estoque(f.produto), falta: f.qtd - estoque(f.produto) }));
};

// ---- kits: receita sem estoque proprio { id, nome, preco, itens: [{ produtoId, qtd }], apelidos } ----
// Junta produto repetido e ignora o que foi apagado.
function componentes(itens, produtoPorId) {
  const total = new Map();
  for (const i of itens || []) total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
  return [...total].map(([id, qtd]) => ({ p: produtoPorId(id), qtd })).filter((c) => c.p);
}

// o que sairia agora do estoque, na ordem de saida; o que faltar, pelo custo do produto
function custoSaida(p, qtd) {
  const tirar = Math.min(qtd, estoque(p)), sai = tirarLotes(p.lotes || [], tirar, p.custo).tirados;
  return somaCustos(qtd > tirar ? [...sai, { qtd: qtd - tirar }] : sai, p);
}
export function somaKit(itens, produtoPorId) {
  const c = componentes(itens, produtoPorId);
  const somar = (valores) => (c.length && valores.every((v) => v != null) ? valores.reduce((s, v) => s + v, 0) : null);
  return { preco: somar(c.map((x) => (x.p.preco == null ? null : x.p.preco * x.qtd))), custo: somar(c.map((x) => custoSaida(x.p, x.qtd))) };
}

export const precoKit = (kit, produtoPorId) => kit.preco ?? somaKit(kit.itens, produtoPorId).preco;

export function disponivelKit(kit, produtoPorId) {
  const c = componentes(kit.itens, produtoPorId);
  return c.length ? Math.min(...c.map((x) => Math.floor(estoque(x.p) / x.qtd))) : 0;
}

// Divide o preco de um kit entre os componentes (maior resto). BigInt para nao perder centavo.
function repartir(valor, comps) {
  const unit = comps.map(({ p }) => p.preco ?? p.custo ?? null);
  const sabidos = unit.filter((v) => v != null);
  const soma = sabidos.reduce((s, v) => s + BigInt(v), 0n);
  // quem nao tem preco nem custo pesa a media dos outros (tudo vezes a quantidade de sabidos, para ficar inteiro)
  let pesos = comps.map((c, k) => (unit[k] == null ? soma : BigInt(unit[k]) * BigInt(sabidos.length)) * BigInt(c.qtd));
  if (!pesos.some((w) => w > 0n)) pesos = comps.map((c) => BigInt(c.qtd));
  const total = pesos.reduce((s, w) => s + w, 0n);
  const partes = pesos.map((w) => Number(BigInt(valor) * w / total));
  const restos = pesos.map((w, k) => ({ k, r: BigInt(valor) * w % total })).sort((a, b) => (a.r > b.r ? -1 : a.r < b.r ? 1 : a.k - b.k));
  let sobra = valor - partes.reduce((s, v) => s + v, 0);
  for (const { k } of restos) { if (!sobra) break; partes[k]++; sobra--; }
  return partes;
}

/** Abre os itens de kit do rascunho ({ kitId, qtd, valor }) em itens por produto. */
export function abrirKits(itens, kitPorId, produtoPorId) {
  const abertos = [], kits = [];
  for (const i of itens) {
    if (i.kitId == null) { abertos.push(i); continue; }
    const kit = kitPorId(i.kitId);
    if (!kit) throw new Error('Esse kit não existe mais.');
    const comps = componentes(kit.itens, produtoPorId);
    if (!comps.length) throw new Error(`O kit ${kit.nome} está sem produtos.`);
    if (!Number.isInteger(i.qtd) || i.qtd <= 0) throw new Error('quantidade invalida');
    const valor = i.valor ?? null;
    const partes = valor == null ? null : repartir(valor, comps);
    const indice = kits.push({ id: kit.id, nome: kit.nome, qtd: i.qtd, valor }) - 1;
    comps.forEach((c, k) => {
      const qtd = c.qtd * i.qtd;
      const linha = (n, v) => abertos.push({ produtoId: c.p.id, qtd: n, valor: v, validade: null, kit: indice });
      if (!partes) return linha(qtd, null);
      // quando nao divide exato, algumas unidades levam 1 centavo a mais
      const total = partes[k] * i.qtd, base = Math.floor(total / qtd), mais = total - base * qtd;
      linha(qtd - mais, base);
      if (mais) linha(mais, base + 1);
    });
  }
  return { itens: abertos, kits };
}

/** Linhas para mostrar na tela: cada kit vira uma linha so, com os produtos dentro. */
export function linhasOperacao(op) {
  const linhas = [], porKit = new Map();
  for (const i of op.itens) {
    const kit = i.kit == null ? null : op.kits?.[i.kit];
    if (!kit) { linhas.push({ nome: i.nome, qtd: i.qtd, valor: i.valor, itens: null }); continue; }
    let k = porKit.get(i.kit);
    if (!k) {
      k = { linha: { nome: kit.nome, qtd: kit.qtd, valor: kit.valor, itens: [] }, prods: new Map() };
      porKit.set(i.kit, k);
      linhas.push(k.linha);
    }
    let p = k.prods.get(i.produtoId);
    if (!p) { p = { nome: i.nome, qtd: 0 }; k.prods.set(i.produtoId, p); k.linha.itens.push(p); }
    p.qtd += i.qtd;
  }
  return linhas;
}

// custo de cada unidade que a cliente comprou e ainda nao devolveu, da venda mais antiga para a mais nova
function vendidasSemVolta(produtoId, clienteId, operacoes) {
  const fila = [];
  const dela = operacoes.filter((o) => !o.desfeita && o.clienteId === clienteId && (o.motivo === 'venda' || o.motivo === 'devolucao_cliente'))
    .sort((a, b) => a.data.localeCompare(b.data));
  for (const o of dela) for (const i of o.itens) {
    if (i.produtoId !== produtoId) continue;
    if (o.motivo === 'devolucao_cliente') { tirarDoFim(fila, i.qtd); continue; }
    const partes = i.lotes?.length && i.lotes.every((l) => l.custo !== undefined) ? i.lotes : [{ custo: i.custo ?? null, qtd: i.qtd }];
    for (const l of partes) fila.push({ custo: l.custo, qtd: l.qtd });
  }
  return fila;
}
// tira as mais recentes da fila e devolve o que saiu, na ordem original
function tirarDoFim(fila, qtd) {
  const r = [];
  while (qtd && fila.length) {
    const x = fila.at(-1), n = Math.min(qtd, x.qtd);
    r.unshift({ custo: x.custo, qtd: n });
    qtd -= n;
    x.qtd -= n;
    if (!x.qtd) fila.pop();
  }
  return r;
}

/**
 * Aplica uma movimentacao. Nao altera o que recebe: devolve { operacao, produtos } para gravar juntos.
 * itens: [{ produtoId, qtd, valor (centavos por unidade), validade, kit (indice em kits, opcional) }]
 * operacoes: o historico, para a devolucao de cliente achar o custo da venda.
 */
export function aplicar({ motivo, itens, kits, cliente = null, data = new Date().toISOString() }, produtoPorId, operacoes = []) {
  const m = MOTIVOS[motivo];
  if (!m) throw new Error('motivo desconhecido');
  if (!itens.length) throw new Error('sem itens');
  const mudados = new Map(), vendidas = new Map(), donos = new Set(), id = novoId();
  // a data do lote e a ordem de saida e diz de que linha ele veio: nunca igual nem anterior ao que ja existe,
  // mesmo com o relogio errado. A data da operacao (o mes do resultado) continua a do celular.
  const vistas = [...operacoes.flatMap((o) => [o.data, ...datasDe(o.itens)]), ...datasDe(itens.map((i) => produtoPorId(i.produtoId) || {}))];
  const base = vistas.reduce((max, t) => Math.max(max, (Date.parse(t) || 0) + 1), Date.parse(data));
  const gravados = itens.map((i, linha) => {
    if (!Number.isInteger(i.qtd) || i.qtd <= 0) throw new Error('quantidade invalida');
    const p = mudados.get(i.produtoId) || { ...produtoPorId(i.produtoId) };
    const antes = p.custo ?? null, compra = motivo === 'compra' && i.valor != null;
    let lotes;
    if (m.tipo === 'entrada') {
      let voltam = [];
      if (motivo === 'devolucao_cliente' && cliente?.id) {
        if (!vendidas.has(p.id)) vendidas.set(p.id, vendidasSemVolta(p.id, cliente.id, operacoes));
        voltam = tirarDoFim(vendidas.get(p.id), i.qtd);
      }
      const resto = i.qtd - voltam.reduce((s, x) => s + x.qtd, 0);
      if (resto) voltam.push({ custo: compra ? i.valor : antes, qtd: resto });
      const entrou = new Date(base + linha).toISOString();
      lotes = voltam.map((x) => ({ validade: i.validade || null, qtd: x.qtd, custo: x.custo ?? antes, data: entrou }));
      const atuais = compra && i.valor !== antes ? fixar(p.lotes || [], antes) : p.lotes || [];
      p.lotes = somarLotes(atuais, lotes, antes);
    } else {
      const r = tirarLotes(p.lotes || [], i.qtd, antes);
      p.lotes = r.lotes;
      lotes = r.tirados;
    }
    mudados.set(p.id, p);
    const g = { produtoId: p.id, nome: p.nome, qtd: i.qtd, valor: i.valor ?? null, custo: custoUnitario(lotes), lotes };
    // a ultima compra com valor e a dona do custo, mesmo se o valor nao mudou: desfazer a de antes nao pode leva-lo
    if (compra) {
      if (!donos.has(p.id)) { g.custoAntes = antes; g.custoDeAntes = p.custoDe ?? null; donos.add(p.id); }
      p.custo = i.valor;
      p.custoDe = id;
    }
    if (i.kit != null) g.kit = i.kit;
    return g;
  });
  return {
    operacao: {
      id, data, tipo: m.tipo, motivo,
      clienteId: cliente?.id || null, clienteNome: cliente?.nome || null, itens: gravados,
      ...(kits?.length ? { kits } : {}),
    },
    produtos: [...mudados.values()],
  };
}

// entradas gravadas antes da 1.16 nao tem data no lote: nao da para saber quais pecas sao dela
function tirarEntradaAntiga(p, item) {
  let falta = item.qtd;
  const lotes = (p.lotes || []).map((l) => ({ ...l })).sort(ordemLote);
  for (const e of item.lotes) {
    let n = e.qtd;
    for (const l of lotes) if ((l.validade || null) === (e.validade || null)) { const x = Math.min(l.qtd, n); l.qtd -= x; n -= x; falta -= x; }
  }
  const resto = lotes.filter((l) => l.qtd > 0);
  if (resto.reduce((s, l) => s + l.qtd, 0) < falta)
    throw new Error(`Não dá para desfazer: parte de ${item.nome} já saiu do estoque.`);
  return tirarLotes(resto, falta).lotes;
}

// tira so as pecas desta entrada. Devolve tambem quantas delas ja nao estao no estoque
function tirarEntrada(p, item) {
  const datas = new Set(item.lotes.map((l) => l.data));
  let falta = item.qtd;
  const lotes = (p.lotes || []).map((l) => {
    const n = datas.has(l.data) ? Math.min(l.qtd, falta) : 0;
    falta -= n;
    return { ...l, qtd: l.qtd - n };
  });
  return { lotes: somarLotes(lotes, [], p.custo ?? null), falta };
}

const DESTA = { compra: 'desta compra', cadastro: 'deste cadastro', ajuste_mais: 'deste acerto', devolucao_cliente: 'desta devolução' };
function jaSairam(n, motivo) {
  const erro = new Error(`${n} ${n === 1 ? 'peça' : 'peças'} ${DESTA[motivo]} já ${n === 1 ? 'saiu' : 'saíram'} do estoque. Se a quantidade está errada, use “Corrigir quantidade”. Se o custo está errado, corrija na página do produto.`);
  erro.explicar = true; // texto comprido: a tela mostra numa folha
  return erro;
}

// O custo do produto ao desfazer uma compra que o mudou: se ela ainda e a dona, volta o de antes;
// senao, a compra seguinte passa a apontar para o de antes dela.
function voltarCusto(p, op, operacoes, ajustadas) {
  const item = op.itens.find((i) => i.produtoId === p.id && i.custoDeAntes !== undefined);
  if (!item) return p;
  if (p.custoDe === op.id) {
    // se ela corrigiu a compra de antes depois desta, vale o valor corrigido que esta no estoque dela
    const dela = operacoes.find((o) => o.id === item.custoDeAntes)?.itens.filter((i) => i.produtoId === p.id && i.valor != null).at(-1);
    const custo = p.lotes.find((l) => l.data && l.data === dela?.lotes[0].data)?.custo ?? item.custoAntes;
    const lotes = custo == null ? p.lotes : fixar(p.lotes, p.custo);
    return { ...comDono(p, custo, item.custoDeAntes), lotes: somarLotes(lotes, [], custo) };
  }
  const aponta = (i) => i.produtoId === p.id && i.custoDeAntes === op.id;
  const seguinte = operacoes.find((o) => o.id !== op.id && !o.desfeita && o.itens.some(aponta));
  if (seguinte) {
    const o = ajustadas.get(seguinte.id) || seguinte;
    ajustadas.set(o.id, { ...o, itens: o.itens.map((i) => (aponta(i) ? { ...i, custoAntes: item.custoAntes, custoDeAntes: item.custoDeAntes } : i)) });
  }
  return p;
}

/** Devolve { operacao, produtos, ajustadas }: ajustadas sao outras operacoes que mudaram e tambem precisam ser gravadas. */
export function desfazer(op, produtoPorId, operacoes = []) {
  if (op.desfeita) throw new Error('Essa movimentação já foi desfeita.');
  const mudados = new Map(), ajustadas = new Map();
  let sairam = 0;
  for (const i of op.itens) {
    const base = mudados.get(i.produtoId) || produtoPorId(i.produtoId);
    if (!base) throw new Error(`O produto ${i.nome} foi apagado.`);
    const p = { ...base };
    if (op.tipo === 'saida') {
      // venda gravada antes da 1.16: volta com o custo anotado nela. Estoque antigo ao preco do produto volta como era
      const voltam = i.lotes.map((l) => {
        const custo = l.custo === undefined ? i.custo ?? null : l.custo;
        return { ...l, custo: !l.data && custo === (p.custo ?? null) ? null : custo };
      });
      p.lotes = somarLotes(p.lotes || [], voltam, p.custo ?? null);
    } else if (i.lotes.every((l) => l.data)) {
      const r = tirarEntrada(p, i);
      p.lotes = r.lotes;
      sairam += r.falta;
    } else p.lotes = tirarEntradaAntiga(p, i);
    mudados.set(p.id, p);
  }
  if (sairam) throw jaSairam(sairam, op.motivo);
  if (op.motivo === 'compra') for (const [id, p] of mudados) mudados.set(id, voltarCusto(p, op, operacoes, ajustadas));
  return { operacao: { ...op, desfeita: new Date().toISOString() }, produtos: [...mudados.values()], ajustadas: [...ajustadas.values()] };
}

export const totalOperacao = (op) => op.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);

// ---- avisos ----
export function diasAteVencer(validade, hoje = new Date()) {
  const [a, m] = validade.split('-').map(Number);
  const fim = new Date(a, m, 0); // ultimo dia do mes impresso na embalagem
  return Math.round((fim - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
}
/** [{ validade, qtd }] juntando os lotes de custos diferentes do mesmo mes. */
export function porValidade(p) {
  const m = new Map();
  for (const l of lotesEmOrdem(p)) m.set(l.validade || null, (m.get(l.validade || null) || 0) + l.qtd);
  return [...m].map(([validade, qtd]) => ({ validade, qtd }));
}
export function avisos(produtos, hoje = new Date(), dias = 60) {
  return {
    baixos: produtos.filter((p) => !p.semRepor && p.minimo > 0 && estoque(p) <= p.minimo),
    vencendo: produtos.flatMap((p) => porValidade(p).filter((l) => l.validade)
      .map((l) => ({ produto: p, ...l, dias: diasAteVencer(l.validade, hoje) })))
      .filter((v) => v.dias <= dias).sort((a, b) => a.dias - b.dias),
  };
}
export const mesAno = (v) => (v ? v.slice(5, 7) + '/' + v.slice(0, 4) : '');

export function resumo(produtos, operacoes, hoje = new Date()) {
  const doMes = operacoes.filter((o) => {
    const d = new Date(o.data);
    return o.motivo === 'venda' && !o.desfeita && d.getMonth() === hoje.getMonth() && d.getFullYear() === hoje.getFullYear();
  });
  // o lucro so conta quem tem os dois precos: sem o de custo, a venda inteira pareceria lucro
  const tem = produtos.filter((p) => estoque(p) > 0), completos = tem.filter((p) => custoEstoque(p) != null && p.preco != null);
  return {
    lucro: completos.reduce((s, p) => s + estoque(p) * p.preco - custoEstoque(p), 0),
    semCusto: tem.filter((p) => custoEstoque(p) == null), semPreco: tem.filter((p) => p.preco == null),
    pecas: produtos.reduce((s, p) => s + estoque(p), 0),
    custo: produtos.reduce((s, p) => s + (p.lotes || []).reduce((t, l) => t + l.qtd * (custoLote(l, p) || 0), 0), 0),
    venda: produtos.reduce((s, p) => s + estoque(p) * (p.preco || 0), 0),
    vendidoMes: doMes.reduce((s, o) => s + totalOperacao(o), 0),
    vendasMes: doMes.length,
  };
}

// ---- painel de vendas (centavos inteiros, datas no horario local) ----
const diaLocal = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const diasEntre = (a, b) => Math.round((diaLocal(b) - diaLocal(a)) / 864e5);
const diasNoMes = (a, m) => new Date(a, m + 1, 0).getDate();

/** [ini, fim) do periodo. Em 'tudo', sem limites. */
export function periodo(tipo, ref) {
  const a = ref.getFullYear(), m = ref.getMonth();
  if (tipo === 'mes') return { ini: new Date(a, m, 1), fim: new Date(a, m + 1, 1) };
  if (tipo === 'ano') return { ini: new Date(a, 0, 1), fim: new Date(a + 1, 0, 1) };
  return { ini: new Date(-8.64e15), fim: new Date(8.64e15) };
}

// Periodo anterior. Se o atual ainda esta correndo, vai so ate o mesmo dia (ou o ultimo, em mes curto).
function periodoAnterior(tipo, ref, hoje) {
  const atual = periodo(tipo, ref);
  const antes = periodo(tipo, tipo === 'mes' ? new Date(ref.getFullYear(), ref.getMonth() - 1, 1) : new Date(ref.getFullYear() - 1, 0, 1));
  const incompleto = hoje >= atual.ini && hoje < atual.fim;
  if (incompleto) {
    const a = antes.ini.getFullYear(), m = tipo === 'mes' ? antes.ini.getMonth() : hoje.getMonth();
    antes.fim = new Date(a, m, Math.min(hoje.getDate(), diasNoMes(a, m)) + 1);
  }
  return { ...antes, incompleto };
}

const feitas = (operacoes) => operacoes.filter((o) => !o.desfeita);
export function primeiraData(operacoes) {
  let menor = null;
  for (const o of feitas(operacoes)) { const d = new Date(o.data); if (!menor || d < menor) menor = d; }
  return menor;
}

// Soma as vendas, devolucoes, perdas e uso proprio de um intervalo.
function somar(produtos, operacoes, ini, fim) {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  const r = { vendas: 0, pecas: 0, receita: 0, custo: 0, perdas: 0, usoProprio: 0, semCliente: 0 };
  const prods = new Map(), clis = new Map(), perdidos = new Map(); // perdidos: perda sem custo conhecido
  const kits = new Map();
  for (const o of feitas(operacoes)) {
    const d = new Date(o.data);
    if (d < ini || d >= fim) continue;
    const sinal = o.motivo === 'venda' ? 1 : o.motivo === 'devolucao_cliente' ? -1 : 0;
    if (!sinal && o.motivo !== 'perda' && o.motivo !== 'uso') continue;
    if (sinal === 1) r.vendas++;
    let totalOp = 0;
    const daOp = !sinal ? [] : (o.kits || []).map((k) => {
      const x = kits.get(k.id) || { id: k.id, nome: k.nome, qtd: 0, receita: 0, custo: 0, semCusto: 0 };
      x.qtd += sinal * k.qtd;
      kits.set(k.id, x);
      return x;
    });
    for (const i of o.itens) {
      const custo = custoDoItem(i, porId.get(i.produtoId)); // do item todo
      if (o.motivo === 'perda') {
        if (custo == null) perdidos.set(i.produtoId, { id: i.produtoId, nome: porId.get(i.produtoId)?.nome ?? i.nome });
        r.perdas += custo || 0;
        continue;
      }
      if (o.motivo === 'uso') { r.usoProprio += custo || 0; continue; }
      const q = sinal * i.qtd, valor = (i.valor || 0) * q;
      totalOp += valor;
      const k = i.kit == null ? null : daOp[i.kit];
      if (k) {
        k.receita += valor;
        if (custo == null) k.semCusto += q; else k.custo += sinal * custo;
      }
      r.pecas += q;
      r.receita += valor;
      const x = prods.get(i.produtoId) || { id: i.produtoId, nome: porId.get(i.produtoId)?.nome ?? i.nome, qtd: 0, receita: 0, custo: 0, semCusto: 0, receitaSemCusto: 0, semPreco: 0 };
      x.qtd += q;
      x.receita += valor;
      if (custo == null) { x.semCusto += q; x.receitaSemCusto += valor; } else { x.custo += sinal * custo; r.custo += sinal * custo; }
      if (i.valor == null) x.semPreco += q;
      prods.set(i.produtoId, x);
    }
    if (!sinal) continue;
    if (!o.clienteId) { r.semCliente += totalOp; continue; }
    const c = clis.get(o.clienteId) || { id: o.clienteId, nome: o.clienteNome, total: 0, compras: 0, ultima: null };
    c.total += totalOp;
    if (sinal === 1) { c.compras++; if (!c.ultima || d > new Date(c.ultima)) c.ultima = o.data; }
    clis.set(o.clienteId, c);
  }
  r.lucro = r.receita - r.custo - r.perdas;
  return { r, prods: [...prods.values()], clis: [...clis.values()], perdidos, kits: [...kits.values()] };
}

// Com estoque, sem venda e sem entrada ha 60 dias ou mais. Nao depende do periodo escolhido.
function parados(produtos, operacoes, hoje, limite = 60) {
  const ultima = new Map(); // id -> { venda, entrada }
  for (const o of feitas(operacoes)) {
    const d = new Date(o.data);
    for (const i of o.itens) {
      const u = ultima.get(i.produtoId) || {};
      if (o.motivo === 'venda' && !(u.venda >= d)) u.venda = d;
      if (o.tipo === 'entrada' && !(u.entrada >= d)) u.entrada = d;
      ultima.set(i.produtoId, u);
    }
  }
  return produtos.flatMap((p) => {
    const qtd = estoque(p), u = ultima.get(p.id);
    const desde = u && [u.venda, u.entrada].filter(Boolean).sort((a, b) => b - a)[0];
    if (!qtd || !desde) return [];
    const dias = diasEntre(desde, hoje);
    return dias >= limite ? [{ produto: p, dias, qtd, valor: custoEstoque(p) }] : [];
  }).sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1));
}

export function painel(produtos, clientes, operacoes, { tipo = 'mes', ref }, hoje = new Date()) {
  ref ||= hoje;
  const { ini, fim } = periodo(tipo, ref);
  const { r, prods, clis, perdidos, kits } = somar(produtos, operacoes, ini, fim);
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]));
  const lista = (campo) => prods.filter((p) => p[campo] > 0).map((p) => ({ id: p.id, nome: p.nome }));

  let comparacao = null;
  if (tipo !== 'tudo') {
    const a = periodoAnterior(tipo, ref, hoje);
    const antes = somar(produtos, operacoes, a.ini, a.fim).r;
    if (antes.vendas) comparacao = { lucro: r.lucro - antes.lucro, ini: a.ini, ate: new Date(a.fim - 1), incompleto: a.incompleto };
  }

  return {
    ...r, tipo, ini, fim, comparacao,
    media: r.vendas ? Math.round(r.receita / r.vendas) : null,
    semCusto: { produtos: [...new Map([...perdidos, ...lista('semCusto').map((p) => [p.id, p])]).values()], receita: prods.reduce((s, p) => s + (p.semCusto > 0 ? p.receitaSemCusto : 0), 0) },
    semPreco: { produtos: lista('semPreco') },
    produtos: prods.filter((p) => p.qtd > 0).map((p) => ({ id: p.id, nome: p.nome, qtd: p.qtd, receita: p.receita, lucro: p.semCusto > 0 ? null : p.receita - p.custo })),
    clientes: clis.filter((c) => c.compras > 0).map((c) => ({ ...c, nome: nomes.get(c.id) ?? c.nome })).sort((a, b) => b.total - a.total),
    kits: kits.filter((k) => k.qtd > 0).map((k) => ({ id: k.id, nome: k.nome, qtd: k.qtd, receita: k.receita, lucro: k.semCusto > 0 ? null : k.receita - k.custo }))
      .sort((a, b) => b.qtd - a.qtd || b.receita - a.receita),
    parados: parados(produtos, operacoes, hoje),
  };
}

/** Receita e lucro de cada mes da lista (Date em qualquer dia do mes). */
export const serieMensal = (produtos, operacoes, meses) => meses.map((mes) => {
  const { ini, fim } = periodo('mes', mes);
  const { r } = somar(produtos, operacoes, ini, fim);
  return { mes: ini, receita: r.receita, lucro: r.lucro };
});

// Desenho da miniatura de um produto sem foto: primeiro pelo nome, depois pela categoria.
const DESENHO_DE = [
  ['brinco', /\b(brincos?|argolas?)\b/],
  ['anel', /\b(anel|aneis|alianca|aliancas)\b/],
  ['colar', /\b(colar|colares|corrente|gargantilha|pingente|pulseiras?|tornozeleira|semi ?joias?|joias?|bijuterias?)\b/],
  ['batom', /\b(batom|batons|gloss|rimel|maquiagem|po compacto|delineador|esmalte)\b/],
  ['creme', /\b(cremes?|hidratante|locao|sabonete|shampoo|condicionador|oleo)\b/],
  ['perfume', /\b(perfumes?|perfumaria|colonia|desodorante|body splash)\b/],
];
export function tipoDesenho(p) {
  for (const t of [semAcento(p.nome), semAcento(p.categoria)]) {
    const achado = DESENHO_DE.find(([, r]) => r.test(t));
    if (achado) return achado[0];
  }
  return 'caixa';
}

// ---- backup ----
export const FORMATO = 'meu-estoque';
export function validarBackup(b) {
  if (!b || b.formato !== FORMATO) throw new Error('Este arquivo não é um backup do Meu Estoque.');
  if (b.versao > 1) throw new Error('Este backup é de uma versão mais nova. Atualize o aplicativo.');
  for (const k of ['produtos', 'clientes', 'operacoes'])
    if (!Array.isArray(b[k]) || b[k].some((x) => !x || typeof x.id !== 'string')) throw new Error('O arquivo de backup está danificado.');
  if (b.produtos.some((p) => typeof p.nome !== 'string' || !Array.isArray(p.lotes) || p.lotes.some((l) => !Number.isInteger(l.qtd) || l.qtd < 0)))
    throw new Error('O arquivo de backup está danificado.');
  // custo e data de cada compra: o backup antigo nao tem
  const loteRuim = (l) => (l.custo != null && !(Number.isInteger(l.custo) && l.custo >= 0)) || (l.data != null && typeof l.data !== 'string');
  if (b.produtos.some((p) => p.lotes.some(loteRuim))) throw new Error('O arquivo de backup está danificado.');
  // backup antigo nao tem kits
  const kitRuim = (k) => !k || typeof k.id !== 'string' || typeof k.nome !== 'string' || !Array.isArray(k.itens)
    || k.itens.some((i) => !i || typeof i.produtoId !== 'string' || !Number.isInteger(i.qtd) || i.qtd <= 0);
  if (b.kits != null && (!Array.isArray(b.kits) || b.kits.some(kitRuim))) throw new Error('O arquivo de backup está danificado.');
  // nem os tipos que ela criou
  if (b.tipos != null && (!Array.isArray(b.tipos) || b.tipos.some((t) => typeof t !== 'string'))) throw new Error('O arquivo de backup está danificado.');
  if (b.operacoes.some((o) => !Array.isArray(o.itens) || !MOTIVOS[o.motivo])) throw new Error('O arquivo de backup está danificado.');
  return b;
}
