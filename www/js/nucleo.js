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

// ---- lotes: [{ validade: 'AAAA-MM' | null, qtd }] ----
export const estoque = (p) => (p.lotes || []).reduce((s, l) => s + l.qtd, 0);

const ordemLote = (a, b) => (a.validade || '9999').localeCompare(b.validade || '9999');

export function somarLotes(lotes, novos) {
  const r = lotes.map((l) => ({ ...l }));
  for (const n of novos) {
    if (!n.qtd) continue;
    const igual = r.find((l) => (l.validade || null) === (n.validade || null));
    if (igual) igual.qtd += n.qtd;
    else r.push({ validade: n.validade || null, qtd: n.qtd });
  }
  return r.filter((l) => l.qtd > 0).sort(ordemLote);
}

// Tira primeiro do que vence antes. Devolve tambem de quais lotes saiu, para poder desfazer.
export function tirarLotes(lotes, qtd) {
  const r = lotes.map((l) => ({ ...l })).sort(ordemLote);
  const tirados = [];
  let falta = qtd;
  for (const l of r) {
    if (!falta) break;
    const n = Math.min(l.qtd, falta);
    if (!n) continue;
    l.qtd -= n;
    falta -= n;
    tirados.push({ validade: l.validade, qtd: n });
  }
  if (falta) throw new Error('estoque insuficiente');
  return { lotes: r.filter((l) => l.qtd > 0), tirados };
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

export function somaKit(itens, produtoPorId) {
  const c = componentes(itens, produtoPorId);
  const somar = (campo) => (c.length && c.every((x) => x.p[campo] != null) ? c.reduce((s, x) => s + x.p[campo] * x.qtd, 0) : null);
  return { preco: somar('preco'), custo: somar('custo') };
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

/**
 * Aplica uma movimentacao. Nao altera o que recebe: devolve { operacao, produtos } para gravar juntos.
 * itens: [{ produtoId, qtd, valor (centavos por unidade), validade, kit (indice em kits, opcional) }]
 */
export function aplicar({ motivo, itens, kits, cliente = null, data = new Date().toISOString() }, produtoPorId) {
  const m = MOTIVOS[motivo];
  if (!m) throw new Error('motivo desconhecido');
  if (!itens.length) throw new Error('sem itens');
  const mudados = new Map();
  const gravados = itens.map((i) => {
    if (!Number.isInteger(i.qtd) || i.qtd <= 0) throw new Error('quantidade invalida');
    const p = mudados.get(i.produtoId) || { ...produtoPorId(i.produtoId) };
    let lotes;
    if (m.tipo === 'entrada') {
      lotes = [{ validade: i.validade || null, qtd: i.qtd }];
      p.lotes = somarLotes(p.lotes || [], lotes);
      if (motivo === 'compra' && i.valor != null) p.custo = i.valor;
    } else {
      const r = tirarLotes(p.lotes || [], i.qtd);
      p.lotes = r.lotes;
      lotes = r.tirados;
    }
    mudados.set(p.id, p);
    const g = { produtoId: p.id, nome: p.nome, qtd: i.qtd, valor: i.valor ?? null, custo: p.custo ?? null, lotes };
    if (i.kit != null) g.kit = i.kit;
    return g;
  });
  return {
    operacao: {
      id: novoId(), data, tipo: m.tipo, motivo,
      clienteId: cliente?.id || null, clienteNome: cliente?.nome || null, itens: gravados,
      ...(kits?.length ? { kits } : {}),
    },
    produtos: [...mudados.values()],
  };
}

export function desfazer(op, produtoPorId) {
  if (op.desfeita) throw new Error('Essa movimentação já foi desfeita.');
  const mudados = new Map();
  for (const i of op.itens) {
    const base = mudados.get(i.produtoId) || produtoPorId(i.produtoId);
    if (!base) throw new Error(`O produto ${i.nome} foi apagado.`);
    const p = { ...base };
    if (op.tipo === 'saida') p.lotes = somarLotes(p.lotes || [], i.lotes);
    else {
      // tira do proprio lote que entrou; se ja foi vendido, tira de outro
      let falta = i.qtd;
      const lotes = (p.lotes || []).map((l) => ({ ...l }));
      for (const e of i.lotes) {
        const l = lotes.find((x) => (x.validade || null) === (e.validade || null));
        const n = Math.min(l?.qtd || 0, e.qtd);
        if (l) l.qtd -= n;
        falta -= n;
      }
      const resto = lotes.filter((l) => l.qtd > 0);
      if (resto.reduce((s, l) => s + l.qtd, 0) < falta)
        throw new Error(`Não dá para desfazer: parte de ${i.nome} já saiu do estoque.`);
      p.lotes = tirarLotes(resto, falta).lotes;
    }
    mudados.set(p.id, p);
  }
  return { operacao: { ...op, desfeita: new Date().toISOString() }, produtos: [...mudados.values()] };
}

export const totalOperacao = (op) => op.itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0);

// ---- avisos ----
export function diasAteVencer(validade, hoje = new Date()) {
  const [a, m] = validade.split('-').map(Number);
  const fim = new Date(a, m, 0); // ultimo dia do mes impresso na embalagem
  return Math.round((fim - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
}
export function avisos(produtos, hoje = new Date(), dias = 60) {
  return {
    baixos: produtos.filter((p) => !p.semRepor && p.minimo > 0 && estoque(p) <= p.minimo),
    vencendo: produtos.flatMap((p) => (p.lotes || []).filter((l) => l.validade && l.qtd > 0)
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
  const tem = produtos.filter((p) => estoque(p) > 0), completos = tem.filter((p) => p.custo != null && p.preco != null);
  return {
    lucro: completos.reduce((s, p) => s + estoque(p) * (p.preco - p.custo), 0),
    semCusto: tem.filter((p) => p.custo == null), semPreco: tem.filter((p) => p.preco == null),
    pecas: produtos.reduce((s, p) => s + estoque(p), 0),
    custo: produtos.reduce((s, p) => s + estoque(p) * (p.custo || 0), 0),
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
      const custo = i.custo ?? porId.get(i.produtoId)?.custo ?? null;
      if (o.motivo === 'perda') {
        if (custo == null) perdidos.set(i.produtoId, { id: i.produtoId, nome: porId.get(i.produtoId)?.nome ?? i.nome });
        r.perdas += (custo || 0) * i.qtd;
        continue;
      }
      if (o.motivo === 'uso') { r.usoProprio += (custo || 0) * i.qtd; continue; }
      const q = sinal * i.qtd, valor = (i.valor || 0) * q;
      totalOp += valor;
      const k = i.kit == null ? null : daOp[i.kit];
      if (k) {
        k.receita += valor;
        if (custo == null) k.semCusto += q; else k.custo += custo * q;
      }
      r.pecas += q;
      r.receita += valor;
      const x = prods.get(i.produtoId) || { id: i.produtoId, nome: porId.get(i.produtoId)?.nome ?? i.nome, qtd: 0, receita: 0, custo: 0, semCusto: 0, receitaSemCusto: 0, semPreco: 0 };
      x.qtd += q;
      x.receita += valor;
      if (custo == null) { x.semCusto += q; x.receitaSemCusto += valor; } else { x.custo += custo * q; r.custo += custo * q; }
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
    return dias >= limite ? [{ produto: p, dias, qtd, valor: p.custo == null ? null : p.custo * qtd }] : [];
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
  // backup antigo nao tem kits
  const kitRuim = (k) => !k || typeof k.id !== 'string' || typeof k.nome !== 'string' || !Array.isArray(k.itens)
    || k.itens.some((i) => !i || typeof i.produtoId !== 'string' || !Number.isInteger(i.qtd) || i.qtd <= 0);
  if (b.kits != null && (!Array.isArray(b.kits) || b.kits.some(kitRuim))) throw new Error('O arquivo de backup está danificado.');
  // nem os tipos que ela criou
  if (b.tipos != null && (!Array.isArray(b.tipos) || b.tipos.some((t) => typeof t !== 'string'))) throw new Error('O arquivo de backup está danificado.');
  if (b.operacoes.some((o) => !Array.isArray(o.itens) || !MOTIVOS[o.motivo])) throw new Error('O arquivo de backup está danificado.');
  return b;
}
