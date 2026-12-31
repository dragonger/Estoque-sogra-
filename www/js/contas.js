// Venda para pagar depois: a conta de cada cliente. Sem tela e sem banco, testado em testes/contas.test.js.
// A divida nunca e gravada pronta: e sempre a soma do que foi para a conta menos o que ela pagou.
// Venda: operacao.naConta (centavos que ficaram para depois). Devolucao que desconta: naConta negativo.
// Cliente: conta = { combinado: 'AAAA-MM-DD' | null, pagamentos: [{ id, data, valor, combinado, antes }] }.
// `antes` e o dia que estava combinado: serve para desfazer. tipo 'devolvido': ela recebeu de volta o credito que tinha.
import { novoId } from './nucleo.js';
import { primeiroNome } from './clientes.js';

const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const inteiro = (n) => (Number.isSafeInteger(n) ? n : 0);
export const diaISO = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
export const daquiA = (dias, hoje = new Date()) => diaISO(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias));
/** 'AAAA-MM-DD' vira Date no fuso do celular (new Date(texto) cairia no dia anterior). */
export function dataDoDia(dia, hora = 0) {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d, hora);
}
const diaCerto = (dia) => (typeof dia === 'string' && DIA.test(dia) && diaISO(dataDoDia(dia)) === dia ? dia : null);

const pagamentosDe = (c) => (Array.isArray(c?.conta?.pagamentos) ? c.conta.pagamentos.filter((p) => p && typeof p.id === 'string' && inteiro(p.valor) > 0) : []);
const combinadoDe = (c) => diaCerto(c?.conta?.combinado);
const comConta = (c, m) => ({ ...c, conta: { combinado: combinadoDe(c), pagamentos: pagamentosDe(c), ...m } });

/** 'hoje', 'atrasada', 'futura', 'semDia', ou null se nao deve nada. */
export function situacao({ saldo, combinado }, hoje = new Date()) {
  if (!(saldo > 0)) return null;
  if (!combinado) return 'semDia';
  const dia = diaISO(hoje);
  return combinado === dia ? 'hoje' : combinado < dia ? 'atrasada' : 'futura';
}

function montar(cliente, ops) {
  const lances = [
    ...ops.map((o) => ({ tipo: o.naConta > 0 ? 'compra' : 'devolucao', id: o.id, data: o.data, valor: o.naConta, operacao: o })),
    ...pagamentosDe(cliente).map((p) => (p.tipo === 'devolvido' ? { tipo: 'devolvido', id: p.id, data: String(p.data ?? ''), valor: p.valor } : { tipo: 'pagamento', id: p.id, data: String(p.data ?? ''), valor: -p.valor })),
  ].sort((a, b) => b.data.localeCompare(a.data));
  const saldo = lances.reduce((s, l) => s + l.valor, 0);
  return { saldo, combinado: saldo > 0 ? combinadoDe(cliente) : null, lances };
}
/** Map id da cliente -> { saldo, combinado, lances (mais novo primeiro) }. Saldo negativo: ela tem credito. */
export function contas(clientes, operacoes) {
  const ops = new Map();
  for (const o of operacoes) {
    if (o.desfeita || !o.clienteId || !inteiro(o.naConta)) continue;
    if (!ops.has(o.clienteId)) ops.set(o.clienteId, []);
    ops.get(o.clienteId).push(o);
  }
  return new Map(clientes.map((c) => [c.id, montar(c, ops.get(c.id) || [])]));
}
export const contaDe = (cliente, operacoes) => contas([cliente], operacoes).get(cliente.id);

/** Quem deve: primeiro quem esta atrasada ha mais tempo; sem dia combinado no fim. */
export function devedoras(clientes, operacoes, hoje = new Date()) {
  const todas = contas(clientes, operacoes);
  return clientes.map((cliente) => ({ cliente, ...todas.get(cliente.id) })).filter((x) => x.saldo > 0)
    .map((x) => ({ ...x, situacao: situacao(x, hoje) }))
    .sort((a, b) => (a.combinado || '9999').localeCompare(b.combinado || '9999') || a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'));
}

function conferirDia(dia, hoje) {
  if (!diaCerto(dia)) throw new Error('Escolha o dia de pagar.');
  if (dia < diaISO(hoje)) throw new Error('Esse dia já passou. Escolha outro.');
  return dia;
}

/** A venda fica na conta. total: o que falta receber desta venda; jaDeu: a parte que ela pagou na hora;
 * saldo: o que ela ja devia (negativo: credito). Se o credito cobre tudo, nao precisa de dia. */
export function venderNaConta(operacao, cliente, { total, jaDeu = 0, combinado, saldo = 0 }, hoje = new Date()) {
  if (!cliente) throw new Error('Escolha quem vai pagar depois.');
  const deu = jaDeu ?? 0;
  if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(deu) || deu < 0) throw new Error('Confira o valor.');
  if (deu >= total) throw new Error('Se ela já pagou tudo, escolha “Sim, já pagou”.');
  const dia = saldo + total - deu > 0 ? conferirDia(combinado, hoje) : null;
  return {
    operacao: { ...operacao, clienteId: cliente.id, clienteNome: cliente.nome, naConta: total - deu, combinado: dia, combinadoAntes: combinadoDe(cliente) },
    cliente: comConta(cliente, { combinado: dia }),
  };
}

/** Devolucao que diminui a divida (nunca alem dela). */
export function descontarDevolucao(operacao, cliente, saldo, total) {
  const valor = Math.min(saldo, total);
  if (!(valor > 0)) throw new Error('Confira o valor.');
  const combinado = valor === saldo ? null : combinadoDe(cliente);
  return { operacao: { ...operacao, naConta: -valor, combinado, combinadoAntes: combinadoDe(cliente) }, cliente: comConta(cliente, { combinado }) };
}

/** proximo: dia combinado para o resto; nao precisa quando ela paga tudo. */
export function receber(cliente, saldo, valor, proximo, agora = new Date()) {
  if (!Number.isSafeInteger(valor) || valor <= 0) throw new Error('Escreva quanto ela pagou.');
  if (valor > saldo) throw new Error(`Ela deve ${reais(saldo)}. O pagamento não pode ser maior.`);
  const combinado = valor === saldo ? null : conferirDia(proximo, agora);
  const p = { id: novoId(), data: agora.toISOString(), valor, combinado, antes: combinadoDe(cliente) };
  return { cliente: comConta(cliente, { combinado, pagamentos: [...pagamentosDe(cliente), p] }), pagamento: p };
}

/** Ela pegou de volta o credito. saldo: o da conta, negativo. */
export function devolverCredito(cliente, saldo, agora = new Date()) {
  if (!(saldo < 0)) throw new Error('Ela não tem crédito.');
  const p = { id: novoId(), tipo: 'devolvido', data: agora.toISOString(), valor: -saldo, combinado: null, antes: combinadoDe(cliente) };
  return { cliente: comConta(cliente, { combinado: null, pagamentos: [...pagamentosDe(cliente), p] }), pagamento: p };
}

export const mudarDia = (cliente, dia, hoje = new Date()) => comConta(cliente, { combinado: conferirDia(dia, hoje) });

// O dia que fica depois de desfazer. cliente e operacoes ja sem o que foi desfeito.
// So volta o dia se ninguem combinou outro depois, e nenhuma compra ou pagamento que ficou combinou o mesmo.
// Quem continua devendo nao fica sem dia.
function voltarDia(cliente, operacoes, desfeito, antes) {
  const atual = combinadoDe(cliente), dela = operacoes.filter((o) => !o.desfeita && o.clienteId === cliente.id && inteiro(o.naConta) > 0);
  const outro = atual && [...dela, ...pagamentosDe(cliente)].some((x) => x.combinado === atual);
  const dia = atual === diaCerto(desfeito) && !outro ? diaCerto(antes) : atual;
  return dia || (contaDe(cliente, operacoes).saldo > 0 ? diaCerto(desfeito) || diaCerto(antes) : null);
}

export function desfazerPagamento(cliente, id, operacoes) {
  const p = pagamentosDe(cliente).find((x) => x.id === id);
  if (!p) throw new Error('Esse pagamento já foi desfeito.');
  const sem = comConta(cliente, { pagamentos: pagamentosDe(cliente).filter((x) => x.id !== id) });
  return comConta(sem, { combinado: voltarDia(sem, operacoes, p.combinado, p.antes) });
}

/** Cliente para gravar junto quando a venda ou a devolucao e desfeita, ou null se nada muda nela. */
export const aoDesfazer = (operacao, cliente, operacoes) => (cliente && inteiro(operacao.naConta)
  ? comConta(cliente, { combinado: voltarDia(cliente, operacoes.filter((o) => o.id !== operacao.id), operacao.combinado, operacao.combinadoAntes) }) : null);

/** O que ela ficou devendo desta compra: o credito que tinha abate. saldo: o da conta, com a compra. */
export const restoDaCompra = (naConta, saldo) => Math.max(0, Math.min(naConta || 0, saldo));

// ---- lembretes ----
export const HORA_AVISO = 9;
const listaE = (l) => l.join(', ').replace(/, ([^,]*)$/, ' e $1');
/** Uma notificacao por dia combinado: [{ quando (ms), titulo, texto, rota }].
 * Os dias que ja passaram vao junto: o Android usa para tirar da barra o aviso de quem ja pagou. */
export function lembretes(clientes, operacoes, agora = new Date()) {
  const dias = new Map();
  for (const d of devedoras(clientes, operacoes, agora)) {
    if (!d.combinado) continue;
    if (!dias.has(d.combinado)) dias.set(d.combinado, []);
    dias.get(d.combinado).push(d);
  }
  return [...dias].map(([dia, l]) => ({
    quando: +dataDoDia(dia, HORA_AVISO),
    ...(l.length === 1
      ? { titulo: `${primeiroNome(l[0].cliente.nome)} combinou de pagar hoje`, texto: `Falta receber ${reais(l[0].saldo)}.`, rota: 'cliente/' + l[0].cliente.id }
      : { titulo: `${l.length} clientes combinaram de pagar hoje`, texto: `${listaE(l.map((x) => primeiroNome(x.cliente.nome)))}. Ao todo, ${reais(l.reduce((s, x) => s + x.saldo, 0))}.`, rota: 'receber' }),
  }));
}

/** Mensagem pronta para o WhatsApp. Quem envia e ela. */
export function textoCobrar(nome, { saldo, combinado }, hoje = new Date()) {
  const quando = !combinado ? '' : combinado === diaISO(hoje) ? ', combinado para hoje' : `, combinado para ${dataDoDia(combinado).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
  return `Oi, ${primeiroNome(nome)}! Tudo bem? Passando para lembrar do pagamento de ${reais(saldo)}${quando}.`;
}
