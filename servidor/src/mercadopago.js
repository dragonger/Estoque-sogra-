// Tudo que fala com o Mercado Pago. Pix pela API de Orders; cartao pelo Checkout Pro (preferencia).
// O resto do servidor so conhece as leituras normalizadas daqui, sempre em centavos inteiros.
const API = 'https://api.mercadopago.com';
const ESPERA = 8000; // o aviso precisa de resposta em 22 s

/** Falha ao falar com o Mercado Pago. So leva o status: nunca o corpo, o token ou dados da cliente. */
export class ErroMP extends Error { constructor(status) { super(`Mercado Pago: ${status || 'sem resposta'}`); this.status = status; } }

// ---------- dinheiro: texto com duas casas, sem conta em ponto flutuante ----------
export const paraValor = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
export function paraCentavos(v) {
  const m = /^(\d{1,12})(?:\.(\d{1,2})0*)?$/.exec(String(v ?? ''));
  return m ? Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0')) : null;
}

/** env.MP_BUSCAR so existe nos testes: no Worker as variaveis sao texto. */
async function chamar(env, metodo, caminho, corpo, chave) {
  let r, v;
  try {
    r = await (env.MP_BUSCAR || fetch)(API + caminho, {
      method: metodo, signal: AbortSignal.timeout(ESPERA), body: corpo ? JSON.stringify(corpo) : undefined,
      headers: { authorization: `Bearer ${env.MP_TOKEN}`, accept: 'application/json', ...(corpo ? { 'content-type': 'application/json' } : {}), ...(chave ? { 'x-idempotency-key': chave } : {}) },
    });
    v = await r.json().catch(() => null);
  } catch { throw new ErroMP(0); }
  if (!r.ok || !v || typeof v !== 'object') throw new ErroMP(r.ok ? 0 : r.status);
  return v;
}

// ---------- leituras: { recurso, referencia, real, estado, valor, devolvido, versao, quando } ----------
// estado: pendente, pago, devolvido, contestado ou morta (recusado, cancelado, vencido)
const momento = (t) => { const n = Date.parse(t ?? ''); return Number.isNaN(n) ? 0 : n; };
const somar = (l) => l.reduce((s, x) => s + (paraCentavos(x) ?? 0), 0);
function fechar(l) {
  if (['pago', 'devolvido', 'contestado'].includes(l.estado) && !l.valor) throw new ErroMP(0); // resposta sem valor: melhor tentar de novo do que adivinhar
  if (l.estado === 'devolvido') l.devolvido = l.valor;
  return l;
}
const ORDER = { processed: 'pago', refunded: 'devolvido', charged_back: 'contestado', canceled: 'morta', cancelled: 'morta', failed: 'morta', expired: 'morta' };
function lerOrder(o) {
  const pagos = o.transactions?.payments || [], volta = (o.transactions?.refunds || []).filter((r) => !r.status || r.status === 'processed');
  let estado = ORDER[o.status] || 'pendente';
  if (o.status === 'processed' && o.status_detail === 'refunded') estado = 'devolvido'; // a doc mostra as duas formas
  let valor = paraCentavos(o.total_paid_amount) || somar(pagos.map((p) => p.paid_amount));
  if (!valor && (estado === 'devolvido' || estado === 'contestado')) valor = paraCentavos(o.total_amount);
  // a consulta de order do Checkout Transparente nao documenta a moeda; o pais vem sempre
  const moeda = o.currency ?? o.currency_id;
  return fechar({ recurso: String(o.id), referencia: o.external_reference, real: moeda ? moeda === 'BRL' : ['BR', 'BRA'].includes(o.country_code),
    estado, valor, devolvido: somar(volta.map((r) => r.amount)), versao: momento(o.last_updated_date), quando: momento(o.last_updated_date) });
}
const PAGAMENTO = { approved: 'pago', refunded: 'devolvido', charged_back: 'contestado', in_mediation: 'contestado', rejected: 'morta', cancelled: 'morta' };
const lerPagamento = (p) => fechar({ recurso: String(p.id), referencia: p.external_reference, real: p.currency_id === 'BRL', estado: PAGAMENTO[p.status] || 'pendente',
  valor: paraCentavos(p.transaction_amount), devolvido: paraCentavos(p.transaction_amount_refunded) ?? 0, versao: momento(p.date_last_updated), quando: momento(p.date_approved) || momento(p.date_last_updated) });

// ---------- Pix (POST /v1/orders) ----------
export const consultarOrder = async (env, id) => lerOrder(await chamar(env, 'GET', `/v1/orders/${encodeURIComponent(id)}`));
export async function criarPix(env, { id, valor, email, minutos, titulo }) {
  const v = paraValor(valor);
  let o = await chamar(env, 'POST', '/v1/orders', {
    type: 'online', processing_mode: 'automatic', external_reference: id, total_amount: v, description: titulo, payer: { email },
    transactions: { payments: [{ amount: v, payment_method: { id: 'pix', type: 'bank_transfer' }, expiration_time: `PT${minutos}M` }] },
  }, id);
  // a doc avisa que a order pode nascer "processing", ainda sem o codigo
  for (let i = 0; i < 4 && !o.transactions?.payments?.[0]?.payment_method?.qr_code; i++) {
    if (!o.id) throw new ErroMP(0);
    await new Promise((ok) => setTimeout(ok, 700));
    o = await chamar(env, 'GET', `/v1/orders/${encodeURIComponent(o.id)}`);
  }
  const p = o.transactions?.payments?.[0], m = p?.payment_method;
  if (!m?.qr_code || !m.qr_code_base64) throw new ErroMP(0);
  return { recurso: String(o.id), copia: m.qr_code, qr: m.qr_code_base64, url: null, expira: momento(p.date_of_expiration) };
}
/** So da para cancelar enquanto espera o pagamento; ja pago, o Mercado Pago recusa. */
export const cancelarPix = (env, id, recurso) => chamar(env, 'POST', `/v1/orders/${encodeURIComponent(recurso)}/cancel`, null, `${id}-cancelar`);

// ---------- cartao (POST /checkout/preferences) ----------
const data = (ms) => new Date(ms).toISOString().replace('Z', '+00:00');
export async function criarCartao(env, { id, valor, expira, titulo, volta }) {
  const p = await chamar(env, 'POST', '/checkout/preferences', {
    items: [{ id, title: titulo, quantity: 1, currency_id: 'BRL', unit_price: Number(paraValor(valor)) }],
    external_reference: id,
    // boleto = ticket; Pix = bank_transfer; loterica = atm. Saldo da conta do Mercado Pago nao pode ser tirado.
    payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'bank_transfer' }, { id: 'atm' }] },
    back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved',
    expires: true, expiration_date_to: data(expira),
    // sem notification_url: ela passaria na frente da URL do painel, que e a que a doc diz que vem assinada
  });
  if (!p.id || !/^https:\/\//.test(p.init_point || '')) throw new ErroMP(0);
  return { recurso: String(p.id), copia: null, qr: null, url: p.init_point, expira };
}
/** Preferencia nao se cancela: ela vence. */
export const vencerCartao = (env, recurso, agora) => chamar(env, 'PUT', `/checkout/preferences/${encodeURIComponent(recurso)}`, { expires: true, expiration_date_to: data(+agora + 60000) });
export const consultarPagamento = async (env, id) => lerPagamento(await chamar(env, 'GET', `/v1/payments/${encodeURIComponent(id)}`));
export async function procurarPagamentos(env, referencia) {
  const q = new URLSearchParams({ sort: 'date_created', criteria: 'desc', external_reference: referencia, range: 'date_created', begin_date: 'NOW-90DAYS', end_date: 'NOW' });
  const { results } = await chamar(env, 'GET', `/v1/payments/search?${q}`);
  if (!Array.isArray(results)) throw new ErroMP(0);
  return results.map(lerPagamento);
}

// ---------- assinatura do aviso ----------
/** HMAC-SHA256 de "id:<data.id minusculo>;request-id:<x-request-id>;ts:<ts>;". O que faltar sai do texto. */
export async function assinaturaValida(segredo, cabecalho, pedidoId, dataId) {
  const p = Object.fromEntries((cabecalho || '').split(',').map((x) => { const i = x.indexOf('='); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }));
  if (!segredo || !p.ts || !/^[0-9a-f]{64}$/i.test(p.v1 || '')) return false;
  const texto = `${dataId ? `id:${dataId.toLowerCase()};` : ''}${pedidoId ? `request-id:${pedidoId};` : ''}ts:${p.ts};`, b = (t) => new TextEncoder().encode(t);
  const chave = await crypto.subtle.importKey('raw', b(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  // verify compara em tempo constante. Aviso velho nao e recusado: ele so faz consultar a API de novo.
  return crypto.subtle.verify('HMAC', chave, Uint8Array.from(p.v1.match(/../g), (h) => parseInt(h, 16)), b(texto));
}
