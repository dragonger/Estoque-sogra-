// Regras dos pedidos e das reservas. Sem tela e sem banco: tudo aqui e testado em testes/pedidos.test.js.
//
// A reserva nunca e gravada no produto: e sempre a soma dos pedidos aprovados. Assim ela nao desencontra do estoque.
// Pedido novo nao reserva nada. O estoque so baixa na entrega, que vira uma venda comum.
import { abrirKits, aplicar, desfazer, diasAteVencer, estoque, mesAno, novoId, precoKit } from './nucleo.js';

export const DIAS_RESERVA = 7;
export const ESTADOS = { novo: 'Novo', aprovado: 'Reservado', entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado' };

const exigir = (pedido, estado, acao) => {
  if (pedido.estado !== estado) throw new Error(`Este pedido está como "${ESTADOS[pedido.estado]}". Não dá para ${acao}.`);
};
const mudar = (pedido, novo) => ({ ...pedido, ...novo, rev: pedido.rev + 1 });
const fimDaReserva = (agora) => { const d = new Date(agora); d.setDate(d.getDate() + DIAS_RESERVA); return d.toISOString(); };
const inteiro = (n) => Number.isInteger(n) && n > 0;

/** itens: [{ produtoId ou kitId, qtd }]. Guarda o nome e o preco vistos na hora do pedido. */
export function criarPedido({ nome, telefone = '', clienteId = null, obs = '', entrega = 'retirar', itens }, { pedidos, produtoPorId, kitPorId }, agora = new Date()) {
  nome = String(nome ?? '').trim();
  if (!nome) throw new Error('Diga de quem é o pedido.');
  if (!itens?.length) throw new Error('Escolha pelo menos um produto.');
  const juntos = new Map();
  for (const i of itens) {
    if (!inteiro(i.qtd)) throw new Error('quantidade invalida');
    const ehKit = i.kitId != null, id = ehKit ? i.kitId : i.produtoId, x = ehKit ? kitPorId(id) : produtoPorId(id);
    if (!x) throw new Error(ehKit ? 'Esse kit não existe mais.' : 'Esse produto não existe mais.');
    const preco = i.preco !== undefined ? i.preco : (ehKit ? precoKit(x, produtoPorId) : x.preco) ?? null;
    const chave = `${ehKit ? 'k' : 'p'}:${id}:${preco}`, tem = juntos.get(chave); // preco diferente fica em linha separada
    if (tem) { tem.qtd += i.qtd; continue; }
    juntos.set(chave, { ...(ehKit ? { kitId: id } : { produtoId: id }), nome: x.nome, qtd: i.qtd, qtdAprovada: null, preco });
  }
  return {
    id: novoId(), codigo: pedidos.reduce((m, p) => Math.max(m, p.codigo), 0) + 1, rev: 1, estado: 'novo', criado: agora.toISOString(),
    nome, telefone: String(telefone ?? '').trim(), clienteId, obs: String(obs ?? '').trim(), entrega, itens: [...juntos.values()],
    fechado: null, reservaAte: null, motivo: null, operacaoId: null,
  };
}

// ---- reservas ----
/** Map produtoId -> quantidade reservada. Com menosId, ignora aquele pedido. */
export function reservas(pedidos, menosId = null) {
  const r = new Map();
  for (const p of pedidos) {
    if (p.estado !== 'aprovado' || p.id === menosId) continue;
    for (const i of p.fechado.itens) r.set(i.produtoId, (r.get(i.produtoId) || 0) + i.qtd);
  }
  return r;
}

/** Quanto do produto ainda pode ser prometido. */
export const disponivel = (produto, reservado) => Math.max(0, estoque(produto) - (reservado.get(produto.id) || 0));

export const reservasDoProduto = (id, pedidos) => pedidos.filter((p) => p.estado === 'aprovado')
  .map((pedido) => ({ pedido, qtd: pedido.fechado.itens.reduce((s, i) => s + (i.produtoId === id ? i.qtd : 0), 0) })).filter((x) => x.qtd);

/** Produtos em que os itens (ja abertos por abrirKits) passam do que esta livre. Serve para avisar na venda de balcao. */
export function emFalta(itens, reservado, produtoPorId) {
  const total = new Map();
  for (const i of itens) total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
  return [...total].map(([id, qtd]) => ({ produto: produtoPorId(id), qtd })).filter((f) => f.produto)
    .map((f) => ({ ...f, livre: disponivel(f.produto, reservado) })).filter((f) => f.livre < f.qtd);
}

/** Produtos com mais reserva do que estoque: aconteceu uma venda, perda ou acerto depois da aprovacao. */
export const conflitos = (pedidos, produtoPorId) => [...reservas(pedidos)]
  .map(([id, qtd]) => ({ id, produto: produtoPorId(id) || null, reservado: qtd }))
  .map((c) => ({ ...c, tem: c.produto ? estoque(c.produto) : 0 })).filter((c) => c.tem < c.reservado);

export const vencidas = (pedidos, agora = new Date()) => pedidos.filter((p) => p.estado === 'aprovado' && new Date(p.reservaAte) < agora);

/** Quanto de cada item da para atender agora, na ordem. Kit e peca avulsa disputam o mesmo estoque. */
export function daParaAtender(pedido, { pedidos, produtoPorId, kitPorId }) {
  const usado = reservas(pedidos, pedido.id);
  return pedido.itens.map((i) => {
    const kit = i.kitId == null ? null : kitPorId(i.kitId);
    if (i.kitId != null ? !kit : !produtoPorId(i.produtoId)) return 0;
    const um = new Map();
    let partes;
    try { partes = kit ? abrirKits([{ kitId: kit.id, qtd: 1 }], () => kit, produtoPorId).itens : [{ produtoId: i.produtoId, qtd: 1 }]; } catch { return 0; }
    for (const c of partes) um.set(c.produtoId, (um.get(c.produtoId) || 0) + c.qtd);
    const n = Math.min(i.qtd, ...[...um].map(([id, q]) => Math.floor(disponivel(produtoPorId(id), usado) / q)));
    for (const [id, q] of um) usado.set(id, (usado.get(id) || 0) + q * n);
    return n;
  });
}

// ---- mudancas de estado: devolvem um pedido novo, nunca alteram o que recebem ----
/** quantidades: uma por item (0 = nao vai). Sem ela, aprova tudo. Congela o preco e o conteudo dos kits. */
export function aprovar(pedido, ctx, quantidades = pedido.itens.map((i) => i.qtd), agora = new Date()) {
  exigir(pedido, 'novo', 'aprovar');
  if (quantidades.length !== pedido.itens.length || quantidades.some((q, k) => !Number.isInteger(q) || q < 0 || q > pedido.itens[k].qtd)) throw new Error('quantidade invalida');
  const itens = pedido.itens.map((i, k) => ({ ...i, qtdAprovada: quantidades[k] })), vao = itens.filter((i) => i.qtdAprovada);
  if (!vao.length) throw new Error('Escolha pelo menos um item, ou recuse o pedido.');
  for (const i of vao) if (i.kitId == null && !ctx.produtoPorId(i.produtoId)) throw new Error(`${i.nome} não existe mais.`);
  const fechado = abrirKits(vao.map((i) => (i.kitId != null ? { kitId: i.kitId, qtd: i.qtdAprovada, valor: i.preco }
    : { produtoId: i.produtoId, qtd: i.qtdAprovada, valor: i.preco, validade: null })), ctx.kitPorId, ctx.produtoPorId);
  const falta = emFalta(fechado.itens, reservas(ctx.pedidos, pedido.id), ctx.produtoPorId);
  if (falta.length) throw new Error('Não tem o bastante livre: ' + falta.map((f) => `${f.produto.nome} (livre: ${f.livre})`).join(', ') + '.');
  return mudar(pedido, { estado: 'aprovado', itens, fechado, reservaAte: fimDaReserva(agora) });
}

export function recusar(pedido, motivo = '') {
  exigir(pedido, 'novo', 'recusar');
  return mudar(pedido, { estado: 'recusado', motivo: String(motivo).trim() || null });
}

export function cancelar(pedido, motivo = '') {
  exigir(pedido, 'aprovado', 'cancelar a reserva');
  return mudar(pedido, { estado: 'cancelado', motivo: String(motivo).trim() || null });
}

/** Comeca de novo o prazo da reserva. */
export function renovar(pedido, agora = new Date()) {
  exigir(pedido, 'aprovado', 'renovar a reserva');
  return mudar(pedido, { reservaAte: fimDaReserva(agora) });
}

/** A entrega vira uma venda. Devolve { pedido, operacao, produtos } para gravar juntos. */
export function entregar(pedido, cliente, produtoPorId, agora = new Date()) {
  exigir(pedido, 'aprovado', 'entregar');
  const total = new Map();
  for (const i of pedido.fechado.itens) total.set(i.produtoId, (total.get(i.produtoId) || 0) + i.qtd);
  for (const [id, qtd] of total) {
    const p = produtoPorId(id), nome = p?.nome ?? pedido.fechado.itens.find((i) => i.produtoId === id).nome ?? 'Um produto';
    if (!p) throw new Error(`${nome} foi apagado do estoque.`);
    if (estoque(p) < qtd) throw new Error(`Falta ${nome}: o pedido leva ${qtd} e o estoque tem ${estoque(p)}.`);
  }
  const r = aplicar({ motivo: 'venda', cliente, data: agora.toISOString(), ...pedido.fechado }, produtoPorId);
  for (const i of r.operacao.itens) {
    const velho = i.lotes.find((l) => l.validade && diasAteVencer(l.validade, agora) < 0);
    if (velho) throw new Error(`${i.nome} tem peça vencida em ${mesAno(velho.validade)}. Registre a perda antes de entregar.`);
  }
  const operacao = { ...r.operacao, pedidoId: pedido.id };
  return { pedido: mudar(pedido, { estado: 'entregue', operacaoId: operacao.id, clienteId: cliente?.id ?? pedido.clienteId }), operacao, produtos: r.produtos };
}

/** Desfaz a venda e devolve o pedido para os reservados. */
export function desfazerEntrega(pedido, operacao, produtoPorId) {
  exigir(pedido, 'entregue', 'desfazer a entrega');
  if (operacao.id !== pedido.operacaoId) throw new Error('Essa venda não é deste pedido.');
  return { ...desfazer(operacao, produtoPorId), pedido: mudar(pedido, { estado: 'aprovado', operacaoId: null }) };
}

export const totalPedido = (p) => p.itens.reduce((s, i) => s + (i.preco || 0) * (i.qtdAprovada ?? i.qtd), 0);

// ---- cliente do pedido: mesmo DDD e mesmos 8 ultimos digitos (com ou sem 55 e com ou sem o nono digito) ----
/** So os digitos, com DDD e sem o 55 do pais. */
export function telefoneInteiro(t) {
  const n = String(t ?? '').replace(/\D/g, '').replace(/^0+/, '');
  return n.length > 11 && n.startsWith('55') ? n.slice(2) : n;
}
export function chaveTelefone(t) {
  const n = telefoneInteiro(t);
  return n.length === 10 || n.length === 11 ? n.slice(0, 2) + n.slice(-8) : null;
}
export function acharCliente(telefone, clientes) {
  const chave = chaveTelefone(telefone);
  const iguais = chave ? clientes.filter((c) => chaveTelefone(c.telefone) === chave) : [];
  return iguais.length === 1 ? iguais[0] : null;
}

// ---- backup ----
export function pedidosValidos(lista) {
  const itemOk = (i) => i && typeof i.nome === 'string' && inteiro(i.qtd) && (typeof i.produtoId === 'string' || typeof i.kitId === 'string');
  return Array.isArray(lista) && lista.every((p) => p && typeof p.id === 'string' && typeof p.nome === 'string' && Object.hasOwn(ESTADOS, p.estado)
    && (p.loja == null || (typeof p.loja.id === 'string' && Number.isInteger(p.loja.numero) && Number.isInteger(p.loja.itens) && p.loja.itens <= 60))
    && Number.isInteger(p.codigo) && Number.isInteger(p.rev) && !Number.isNaN(Date.parse(p.criado)) && Array.isArray(p.itens) && p.itens.every(itemOk)
    && (!['aprovado', 'entregue'].includes(p.estado) || (!Number.isNaN(Date.parse(p.reservaAte)) && Array.isArray(p.fechado?.itens) && Array.isArray(p.fechado.kits)
      && p.fechado.itens.length > 0 && p.fechado.itens.every((i) => i && typeof i.produtoId === 'string' && inteiro(i.qtd)))));
}
