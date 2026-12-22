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
export const dinheiroCampo = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));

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

/**
 * Aplica uma movimentacao. Nao altera o que recebe: devolve { operacao, produtos } para gravar juntos.
 * itens: [{ produtoId, qtd, valor (centavos por unidade), validade }]
 */
export function aplicar({ motivo, itens, cliente = null, data = new Date().toISOString() }, produtoPorId) {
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
    return { produtoId: p.id, nome: p.nome, qtd: i.qtd, valor: i.valor ?? null, custo: p.custo ?? null, lotes };
  });
  return {
    operacao: {
      id: novoId(), data, tipo: m.tipo, motivo,
      clienteId: cliente?.id || null, clienteNome: cliente?.nome || null, itens: gravados,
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
    baixos: produtos.filter((p) => p.minimo > 0 && estoque(p) <= p.minimo),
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
  return {
    pecas: produtos.reduce((s, p) => s + estoque(p), 0),
    custo: produtos.reduce((s, p) => s + estoque(p) * (p.custo || 0), 0),
    venda: produtos.reduce((s, p) => s + estoque(p) * (p.preco || 0), 0),
    vendidoMes: doMes.reduce((s, o) => s + totalOperacao(o), 0),
    vendasMes: doMes.length,
  };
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
  if (b.operacoes.some((o) => !Array.isArray(o.itens) || !MOTIVOS[o.motivo])) throw new Error('O arquivo de backup está danificado.');
  return b;
}
