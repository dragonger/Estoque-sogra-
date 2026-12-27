// O que comprar e quanto. Sem tela e sem banco: tudo aqui e testado em testes/reposicao.test.js.
import { abrirKits, diasAteVencer, estoque, semAcento } from './nucleo.js';
import { reservas } from './pedidos.js';

const JANELA = 90; // dias de vendas olhados
const PISO = 30; // menor divisor do ritmo: poucas vendas em poucos dias nao viram muito
const FOLGA = 0.84; // folga de Poisson, cobre uns 80% das vezes

const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Uma passada nas operacoes. Guarda, por produto e por dia (0 = hoje), o que entrou, saiu e foi vendido.
function historico(ids, operacoes, hoje) {
  const por = new Map(ids.map((id) => [id, { mudou: new Map(), vendeu: new Set(), unidades: 0, vendas: 0 }]));
  const agora = meiaNoite(hoje);
  for (const o of operacoes) {
    if (o.desfeita) continue;
    const dia = Math.round((agora - meiaNoite(new Date(o.data))) / 864e5);
    if (!(dia < JANELA)) continue;
    const sinal = o.tipo === 'entrada' ? 1 : -1;
    // data no futuro (relogio errado) nao conta como venda, mas ja esta no estoque atual
    const venda = dia < 0 ? 0 : o.motivo === 'venda' ? 1 : o.motivo === 'devolucao_cliente' ? -1 : 0;
    const nestaVenda = new Set();
    for (const i of o.itens) {
      const x = por.get(i.produtoId);
      if (!x) continue;
      const d = Math.max(0, dia);
      x.mudou.set(d, (x.mudou.get(d) || 0) + sinal * i.qtd);
      if (!venda) continue;
      x.unidades += venda * i.qtd;
      if (venda > 0) { x.vendeu.add(dia); nestaVenda.add(x); }
    }
    for (const x of nestaVenda) x.vendas++;
  }
  return por;
}

const PEDIRAM = 60; // dias em que o que faltou num pedido ainda pesa

// Por produto: o que faltou em pedidos e ainda nao teve compra depois. Aceita pedido antigo e backup estragado.
function faltaram(pedidos, operacoes, hoje) {
  const comprado = new Map(), total = new Map();
  for (const o of operacoes) {
    if (o.desfeita || o.motivo !== 'compra') continue;
    for (const i of o.itens) comprado.set(i.produtoId, Math.max(comprado.get(i.produtoId) || 0, Date.parse(o.data) || 0));
  }
  for (const p of pedidos) {
    const quando = Date.parse(p.faltouEm), dia = Math.round((meiaNoite(hoje) - meiaNoite(new Date(quando))) / 864e5);
    if (!Array.isArray(p.faltou) || !(dia <= PEDIRAM)) continue;
    for (const i of p.faltou) {
      if (!Number.isInteger(i?.qtd) || i.qtd <= 0 || comprado.get(i.produtoId) > quando) continue;
      total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
    }
  }
  return total;
}

// Anda de hoje para tras refazendo o estoque: conta o dia que comecou com peca ou que teve venda.
function diasComEstoque(atual, { mudou, vendeu }) {
  let tinha = atual, dias = 0;
  for (let d = 0; d < JANELA; d++) {
    tinha -= mudou.get(d) || 0; // agora e o estoque no comeco do dia d
    if (tinha > 0 || vendeu.has(d)) dias++;
  }
  return dias;
}

// Divisor do ritmo. Com 30 dias de estoque ou mais, so eles contam. Com menos (peca que chega e sai no mesmo dia),
// vai puxando para o tempo desde o primeiro movimento: senao 1 por mes viraria 3 por mes.
function diasDoRitmo(total, x) {
  const dias = diasComEstoque(total, x);
  if (dias >= PISO) return dias;
  const desde = Math.min(JANELA, Math.max(0, ...x.mudou.keys()) + 1);
  return Math.max(PISO, Math.round(dias + ((PISO - dias) / PISO) * desde));
}

// Reservado nos pedidos aprovados mais o que esta nos pedidos novos.
function comprometidos(pedidos, kitPorId, produtoPorId) {
  const total = reservas(pedidos);
  for (const p of pedidos) {
    if (p.estado !== 'novo') continue;
    for (const i of p.itens) {
      let partes = [i];
      if (i.kitId != null) {
        try { partes = abrirKits([{ kitId: i.kitId, qtd: i.qtd }], kitPorId, produtoPorId).itens; } catch { continue; } // kit apagado ou vazio
      }
      for (const c of partes) total.set(c.produtoId, (total.get(c.produtoId) || 0) + c.qtd);
    }
  }
  return total;
}

export function reposicao({ produtos, operacoes, pedidos, kitPorId, produtoPorId, dias = 30 }, hoje = new Date()) {
  const hist = historico(produtos.map((p) => p.id), operacoes, hoje);
  const preso = comprometidos(pedidos, kitPorId, produtoPorId);
  const faltou = faltaram(pedidos, operacoes, hoje);
  return produtos.map((produto) => {
    const x = hist.get(produto.id), total = estoque(produto), minimo = produto.minimo > 0 ? produto.minimo : 0;
    const tem = (produto.lotes || []).reduce((s, l) => s + (l.validade && diasAteVencer(l.validade, hoje) < 0 ? 0 : l.qtd), 0);
    const comprometido = preso.get(produto.id) || 0, posicao = tem - comprometido, falta = Math.max(0, -posicao);
    const base = x.vendas >= 2 && x.unidades >= 3 ? 'vendas' : 'minimo';
    const divisor = base === 'vendas' ? diasDoRitmo(total, x) : 0;
    const ritmo = divisor ? x.unidades / divisor : 0;
    const media = divisor ? (x.unidades * dias) / divisor : null; // multiplica antes para nao sobrar resto
    // "nao vou repor": so entra se faltar para um pedido
    const alvo = produto.semRepor ? 0 : Math.max(media ? Math.ceil(media + FOLGA * Math.sqrt(media)) : 0, minimo ? minimo + 1 : 0);
    const pediram = produto.semRepor ? 0 : faltou.get(produto.id) || 0;
    const motivo = falta > 0 ? 'pedido' : produto.semRepor ? null : minimo && posicao <= minimo ? 'acabando' : media != null && posicao < media ? 'ritmo' : pediram ? 'pediram' : null;
    return {
      produto, tem, comprometido, falta, media,
      porMes: divisor ? Math.round((x.unidades * 30) / divisor) : null,
      duraDias: ritmo > 0 ? Math.floor(Math.max(0, posicao) / ritmo) : null,
      sugestao: Math.max(0, alvo - posicao, falta, pediram),
      pediram, base, motivo,
    };
  });
}

export const listaDeCompras = (dados, hoje = new Date()) => reposicao(dados, hoje).filter((i) => i.motivo && i.sugestao > 0);

/** Para a ficha do produto. */
export function ritmoDe(produto, operacoes, hoje = new Date(), { pedidos = [], kitPorId = () => null, produtoPorId = () => produto } = {}) {
  const [{ porMes, duraDias, base }] = reposicao({ produtos: [produto], operacoes, pedidos, kitPorId, produtoPorId }, hoje);
  return { porMes, duraDias, base };
}

/** [[marca, itens]] em ordem alfabetica, 'Sem marca' por ultimo. 'Avon' e 'avon' ficam juntas. */
export function porMarca(itens) {
  const grupos = new Map();
  for (const i of itens) {
    const marca = String(i.produto.marca || '').trim(), chave = semAcento(marca);
    if (!grupos.has(chave)) grupos.set(chave, [marca || 'Sem marca', []]);
    grupos.get(chave)[1].push(i);
  }
  return [...grupos].sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b, 'pt-BR'))
    .map(([, [marca, lista]]) => [marca, [...lista].sort((a, b) => a.produto.nome.localeCompare(b.produto.nome, 'pt-BR'))]);
}

/** Texto para o WhatsApp. Usa i.qtd (o que ela escolheu) ou a sugestao. Sem preco nem nome de cliente. */
export const textoDaLista = (itens) => porMarca(itens)
  .map(([marca, lista]) => [`${marca}:`, ...lista.map((i) => `- ${i.qtd ?? i.sugestao} ${i.produto.nome}`)].join('\n'))
  .join('\n\n');
