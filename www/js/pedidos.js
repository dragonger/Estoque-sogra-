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

// ---- prazo da reserva e dia combinado ('AAAA-MM-DD' no relogio do celular) ----
const doisDigitos = (n) => String(n).padStart(2, '0');
export const diaDe = (d) => { d = new Date(d); return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`; };
/** O dia como data local: new Date('AAAA-MM-DD') seria em UTC, um dia antes no Brasil. */
export const dataDoDia = (dia, h = 0, m = 0, s = 0) => { const [a, me, d] = dia.split('-').map(Number); return new Date(a, me - 1, d, h, m, s); };
export const diaValido = (dia) => typeof dia === 'string' && /^[12]\d{3}-\d{2}-\d{2}$/.test(dia) && diaDe(dataDoDia(dia)) === dia;

export const passouDoPrazo = (p, agora = new Date()) => p.estado === 'aprovado' && new Date(p.reservaAte) < agora;
/** Passou do prazo e ninguem marcou dia de hoje em diante. */
export const reservaVencida = (p, agora = new Date()) => passouDoPrazo(p, agora) && !(p.dia >= diaDe(agora));
export const vencidas = (pedidos, agora = new Date()) => pedidos.filter((p) => reservaVencida(p, agora));
export const diaPassaDoPrazo = (p) => p.estado === 'aprovado' && !!p.dia && p.dia > diaDe(p.reservaAte);

/** Marca o dia combinado, ou apaga com null. E so dela: nao muda rev nem o prazo, entao nada vai para a loja. */
export function marcarDia(pedido, dia) {
  exigir(pedido, 'aprovado', 'marcar o dia');
  const { dia: _, ...resto } = pedido;
  if (dia == null) return resto;
  if (!diaValido(dia)) throw new Error('Escolha um dia que exista.');
  return { ...resto, dia };
}
/** Primeiro quem tem dia, do mais antigo ao mais distante; o resto fica na ordem em que veio. */
export const porDia = (pedidos) => [...pedidos].sort((a, b) => (!a.dia) - (!b.dia) || (a.dia || '').localeCompare(b.dia || ''));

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

export const PECA_ACABOU = 'A peça acabou';
/** Pecas que ela pediu e nao tinha: [{ produtoId, qtd }]. quantidades: o que foi aprovado de cada item.
 * So conta peca de item que ficou de fora ou com menos, e so o que passa do estoque nao vencido e livre. */
export function pecasQueFaltaram(pedido, quantidades, { pedidos, produtoPorId, kitPorId }, agora = new Date()) {
  const pediu = new Map(), fora = new Set(), presos = reservas(pedidos, pedido.id);
  pedido.itens.forEach((i, k) => {
    let partes = [i];
    if (i.kitId != null) { try { partes = abrirKits([{ kitId: i.kitId, qtd: i.qtd }], kitPorId, produtoPorId).itens; } catch { return; } } // kit apagado ou vazio
    for (const c of partes) {
      pediu.set(c.produtoId, (pediu.get(c.produtoId) || 0) + c.qtd);
      if (quantidades[k] < i.qtd) fora.add(c.produtoId);
    }
  });
  return [...fora].filter(produtoPorId).map((id) => {
    const bons = (produtoPorId(id).lotes || []).filter((l) => !l.validade || diasAteVencer(l.validade, agora) >= 0);
    return { produtoId: id, qtd: Math.max(0, pediu.get(id) - disponivel({ id, lotes: bons }, presos)) };
  }).filter((f) => f.qtd);
}
const anotarFalta = (...x) => { const faltou = pecasQueFaltaram(...x); return faltou.length ? { faltou, faltouEm: x[3].toISOString() } : {}; };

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
  return mudar(pedido, { estado: 'aprovado', itens, fechado, reservaAte: fimDaReserva(agora), ...(pedido.loja ? { avisar: true } : {}), ...anotarFalta(pedido, quantidades, ctx, agora) });
}

/** Com ctx e o motivo PECA_ACABOU, anota tambem o que faltou. */
export function recusar(pedido, motivo = '', ctx = null, agora = new Date()) {
  exigir(pedido, 'novo', 'recusar');
  const falta = ctx && motivo === PECA_ACABOU ? anotarFalta(pedido, pedido.itens.map(() => 0), ctx, agora) : {};
  return mudar(pedido, { estado: 'recusado', motivo: String(motivo).trim() || null, ...falta });
}

export function cancelar(pedido, motivo = '') {
  exigir(pedido, 'aprovado', 'cancelar a reserva');
  return mudar(pedido, { estado: 'cancelado', motivo: String(motivo).trim() || null });
}

/** Ate quando fica guardado se renovar agora: mais 7 dias, ou o fim do dia combinado se ele for depois. */
export function novoPrazo(pedido, agora = new Date()) {
  const fim = fimDaReserva(agora);
  return pedido.dia > diaDe(fim) ? dataDoDia(pedido.dia, 23, 59, 59).toISOString() : fim;
}
/** Comeca de novo o prazo da reserva. */
export function renovar(pedido, agora = new Date()) {
  exigir(pedido, 'aprovado', 'renovar a reserva');
  return mudar(pedido, { reservaAte: novoPrazo(pedido, agora) });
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
  return { pedido: mudar(pedido, { estado: 'entregue', ...(pedido.avisar ? { avisar: false } : {}), operacaoId: operacao.id, clienteId: cliente?.id ?? pedido.clienteId }), operacao, produtos: r.produtos };
}

/** Desfaz a venda e devolve o pedido para os reservados. */
export function desfazerEntrega(pedido, operacao, produtoPorId) {
  exigir(pedido, 'entregue', 'desfazer a entrega');
  if (operacao.id !== pedido.operacaoId) throw new Error('Essa venda não é deste pedido.');
  return { ...desfazer(operacao, produtoPorId), pedido: mudar(pedido, { estado: 'aprovado', operacaoId: null }) };
}

/** Ela abriu a resposta no WhatsApp. Como o dia: e so dela, nao muda rev, entao nada vai para a loja. */
export const avisou = (pedido) => ({ ...pedido, avisar: false });

export const totalPedido = (p) => p.itens.reduce((s, i) => s + (i.preco || 0) * (i.qtdAprovada ?? i.qtd), 0);

// ---- Pix direto: o dinheiro cai na chave dela e quem confere e ela ----
/** Quanto do Pix direto continua com ela. */
export const pixComEla = (p) => (p.pixRecebido ? p.pixRecebido.valor - (p.pixRecebido.devolvido || 0) : 0);
/** "Recebi o Pix": vale o total aprovado. */
export function receberPix(pedido, agora = new Date()) {
  exigir(pedido, 'aprovado', 'marcar o Pix');
  if (pixComEla(pedido) > 0) throw new Error('O Pix deste pedido já está marcado.');
  const valor = totalPedido(pedido);
  if (!(valor > 0)) throw new Error('Este pedido está sem preço.');
  return mudar(pedido, { pixRecebido: { valor, quando: agora.toISOString() } });
}
/** Marcou errado. Fica null (e nao sem o campo) para a loja nao trazer a marca de volta. */
export function desfazerPix(pedido) {
  if (!pedido.pixRecebido) throw new Error('Este pedido não tem Pix marcado.');
  if (pedido.estado === 'entregue') throw new Error('Desfaça a entrega primeiro.');
  return mudar(pedido, { pixRecebido: null });
}
/** "Ja devolvi", de um pedido que nao vai acontecer. Com desfazer, volta a marca. */
export function devolverPix(pedido, desfazer = false) {
  if (!['cancelado', 'recusado'].includes(pedido.estado) || !pedido.pixRecebido) throw new Error('Não há Pix para devolver neste pedido.');
  const { valor, quando } = pedido.pixRecebido;
  return mudar(pedido, { pixRecebido: { valor, quando, ...(desfazer ? {} : { devolvido: valor }) } });
}

// ---- cliente do pedido: mesmo DDD e mesmos 8 ultimos digitos (com ou sem 55 e com ou sem o nono digito) ----
const SO_NUMERO = /^[\d\s().+-]*$/;
const semParentese = (t) => String(t ?? '').trim().replace(/^\(\s*\+/, '+');
const COM_PAIS = /^(\+|00)/;
const DDD_55 = /^(\(55\)|55\s)\s*\d{4,5}-/; // ja escrito como DDD 55: nao e o pais
/** So os digitos, com DDD e sem o 55 do pais. */
export function telefoneInteiro(t) {
  const s = semParentese(t), n = s.replace(/\D/g, '').replace(/^0+/, '');
  if (!n.startsWith('55') || DDD_55.test(s)) return n;
  const resto = n.slice(2).replace(/^0+/, ''); // +55 (011): o zero antes do DDD tambem sai
  // com + ou 00 o 55 e o pais mesmo faltando numero; sem, so quando sobra um numero inteiro (o DDD 55 tem ate 11)
  return COM_PAIS.test(s) || /^[1-9]\d{9,10}$/.test(resto) ? resto : n;
}
/** Os digitos com DDD se o texto e um telefone brasileiro completo; senao null (ramal, recado, estrangeiro). */
export function numeroBrasileiro(t) {
  const s = semParentese(t);
  // "3456-7890 12": numero sem DDD e mais alguma coisa; juntar os digitos inventaria um DDD
  if (!SO_NUMERO.test(s) || /^\d{4,5}-\d{4}(?!\d)\D*\d/.test(s)) return null;
  if (COM_PAIS.test(s) && !s.replace(/\D/g, '').replace(/^0+/, '').startsWith('55')) return null;
  const d = telefoneInteiro(s);
  return /^[1-9]{2}(9\d{8}|[2-9]\d{7})$/.test(d) ? d : null;
}
/** (11) 98765-4321 ou (11) 3456-7890. O que nao e telefone brasileiro fica como ela escreveu. */
export function formatarTelefone(t) {
  const d = numeroBrasileiro(t);
  return d ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : String(t ?? '').trim();
}
/**
 * Enquanto ela digita: so celular completo, e so se ela digitou apenas numeros (nada do que ela escreveu some).
 * Fixo, e o que comeca com 55 sem o +, esperam ela sair do campo: ainda podem ser o comeco de um numero maior.
 */
export function formatarDigitando(t) {
  if (!/^\+?\d+$/.test(t) || /^0*55/.test(t)) return t;
  return numeroBrasileiro(t)?.length === 11 ? formatarTelefone(t) : t;
}
/** Dica (nao impede salvar) para telefone que o WhatsApp nao vai abrir. '' quando esta bom ou nao e numero daqui. */
export function dicaTelefone(t) {
  const s = semParentese(t);
  if (!SO_NUMERO.test(s) || !/\d/.test(s) || /^(\+|00)(?!\s*55|55)/.test(s) || numeroBrasileiro(s) && !/^\d{2}9\d{7}$/.test(numeroBrasileiro(s))) return '';
  const n = telefoneInteiro(s).length;
  return n === 8 || n === 9 ? 'Falta o DDD: sem ele o WhatsApp não abre.' : 'Confira o número: assim o WhatsApp pode não abrir.';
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
    && (p.pixRecebido == null || (inteiro(p.pixRecebido.valor) && p.pixRecebido.valor <= 1e9 && !Number.isNaN(Date.parse(p.pixRecebido.quando))
      && (p.pixRecebido.devolvido == null || (inteiro(p.pixRecebido.devolvido) && p.pixRecebido.devolvido <= p.pixRecebido.valor))))
    && (p.dia == null || diaValido(p.dia)) && (p.faltouEm == null || !Number.isNaN(Date.parse(p.faltouEm)))
    && (p.faltou == null || (Array.isArray(p.faltou) && p.faltou.every((f) => f && typeof f.produtoId === 'string' && inteiro(f.qtd))))
    && Number.isInteger(p.codigo) && Number.isInteger(p.rev) && !Number.isNaN(Date.parse(p.criado)) && Array.isArray(p.itens) && p.itens.every(itemOk)
    && (!['aprovado', 'entregue'].includes(p.estado) || (!Number.isNaN(Date.parse(p.reservaAte)) && Array.isArray(p.fechado?.itens) && Array.isArray(p.fechado.kits)
      && p.fechado.itens.length > 0 && p.fechado.itens.every((i) => i && typeof i.produtoId === 'string' && inteiro(i.qtd)))));
}
