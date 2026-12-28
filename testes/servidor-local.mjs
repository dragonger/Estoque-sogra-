// Roda o servidor da loja dentro do Node, com o banco na memoria. So para os testes.
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import servidor from '../servidor/src/index.js';
import servidorBackup from '../servidor-backup/src/index.js';

const raiz = fileURLToPath(new URL('../servidor/', import.meta.url));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
export const CHAVE = 'ab'.repeat(32), SLUG = 'joana-abc123';
const MP_TOKEN = 'token-de-mentira', MP_ASSINATURA = 'segredo-de-mentira';

/** PNG de verdade, com cara de QR, mas que nao abre em banco nenhum. */
function pngDeMentira(n = 29, z = 8) {
  const linhas = Buffer.alloc(n * z * (n * z + 1)), sorte = randomBytes(n * n);
  const olho = (x, y) => { const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); return d <= 3 ? d !== 2 : null; };
  for (let y = 0; y < n * z; y++) for (let x = 0; x < n * z; x++) {
    const i = Math.floor(x / z), j = Math.floor(y / z), o = i < 8 && j < 8 ? olho(i, j) ?? false : i > n - 9 && j < 8 ? olho(n - 1 - i, j) ?? false : i < 8 && j > n - 9 ? olho(i, n - 1 - j) ?? false : sorte[j * n + i] > 127;
    linhas[y * (n * z + 1) + 1 + x] = o ? 0 : 255;
  }
  const bloco = (t, d) => { const c = Buffer.concat([Buffer.from(t), d]), b = Buffer.alloc(c.length + 8); b.writeUInt32BE(d.length); c.copy(b, 4); b.writeUInt32BE(crc32(c), c.length + 4); return b; };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(n * z); cab.writeUInt32BE(n * z, 4); cab[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]).toString('base64');
}

/** Mercado Pago de mentira, com os formatos da documentacao. Recusa o que a API de verdade recusaria. */
function mercadoPago() {
  const m = { orders: new Map(), preferencias: new Map(), pagamentos: new Map(), chaves: new Map(), chamadas: [], fora: false, recusaCancelar: false, semCodigo: 0, demora: 0 };
  const r = (v, status = 200) => new Response(JSON.stringify(v), { status });
  let relogio = 0;
  m.agora = () => new Date(Date.now() + ++relogio).toISOString();
  const nova = (p) => p + randomBytes(13).toString('hex').toUpperCase();
  m.buscar = async (url, { method, headers, body } = {}) => {
    const u = new URL(url), c = body ? JSON.parse(body) : null, partes = u.pathname.split('/').slice(1);
    m.chamadas.push({ metodo: method, caminho: u.pathname, corpo: c, chave: headers['x-idempotency-key'] });
    if (m.fora) throw new TypeError('sem rede');
    if (m.demora) await new Promise((ok) => setTimeout(ok, m.demora));
    if (u.origin !== 'https://api.mercadopago.com' || headers.authorization !== `Bearer ${MP_TOKEN}`) return r({}, 401);
    if (partes[1] === 'orders') {
      const chave = headers['x-idempotency-key'];
      if (method === 'POST' && !chave) return r({}, 400);
      if (method === 'POST' && partes.length === 2) {
        if (m.chaves.has(chave)) return m.chaves.get(chave).body === body ? r(m.orders.get(m.chaves.get(chave).id), 201) : r({}, 409);
        const p = c.transactions?.payments?.[0], min = /^PT(\d+)M$/.exec(p?.expiration_time || '');
        if (!/^\d+\.\d\d$/.test(c.total_amount) || p?.amount !== c.total_amount || p.payment_method?.id !== 'pix' || !c.payer?.email || !/^[\w-]{1,64}$/.test(c.external_reference) || c.processing_mode !== 'automatic' || !min || min[1] < 30 || min[1] > 43200) return r({}, 400);
        const id = nova('ORD'), t = m.agora(), falta = m.semCodigo > 0;
        const o = { id, type: 'online', processing_mode: 'automatic', external_reference: c.external_reference, total_amount: c.total_amount, country_code: 'BRA', created_date: t, last_updated_date: t, status: 'action_required', status_detail: 'waiting_transfer',
          transactions: { payments: [{ id: nova('PAY'), amount: p.amount, status: 'action_required', status_detail: 'waiting_transfer', date_of_expiration: new Date(Date.now() + min[1] * 60000).toISOString(),
            payment_method: { id: 'pix', type: 'bank_transfer', qr_code: `00020126PIX-DE-MENTIRA-NAO-PAGUE${id}6304ABCD`, qr_code_base64: pngDeMentira() } }] } };
        m.orders.set(id, o); m.chaves.set(chave, { id, body });
        return r(falta ? { ...o, status: 'processing', transactions: {} } : o, 201);
      }
      const o = m.orders.get(partes[2]);
      if (!o) return r({}, 404);
      if (method === 'POST' && partes[3] === 'cancel') {
        if (m.recusaCancelar || o.status !== 'action_required') return r({}, 409);
        Object.assign(o, { status: 'canceled', status_detail: 'canceled_transaction', last_updated_date: m.agora() });
      }
      if (m.semCodigo > 0) { m.semCodigo--; return r({ ...o, status: 'processing', transactions: {} }); }
      return r(o);
    }
    if (partes[0] === 'checkout') {
      if (method === 'POST') {
        const tipos = c.payment_methods.excluded_payment_types.map((x) => x.id);
        if (!c.items.every((i) => typeof i.unit_price === 'number' && i.currency_id === 'BRL') || !tipos.includes('ticket') || !tipos.includes('bank_transfer')) return r({}, 400);
        const id = '123-' + randomBytes(16).toString('hex');
        m.preferencias.set(id, { ...c, id, init_point: `https://mercadopago.teste/checkout/v1/redirect?pref_id=${id}` });
        return r(m.preferencias.get(id), 201);
      }
      const p = m.preferencias.get(partes[2]);
      if (!p) return r({}, 404);
      if (m.recusaCancelar) return r({}, 500);
      return r(Object.assign(p, c));
    }
    if (partes[2] === 'search') return r({ paging: {}, results: [...m.pagamentos.values()].filter((p) => p.external_reference === u.searchParams.get('external_reference')) });
    const p = m.pagamentos.get(partes[2]);
    return p ? r(p) : r({}, 404);
  };
  m.pagarOrder = (o, valor = o.total_amount) => { const t = m.agora(); Object.assign(o, { status: 'processed', status_detail: 'accredited', total_paid_amount: valor, last_updated_date: t }); Object.assign(o.transactions.payments[0], { status: 'processed', status_detail: 'accredited', paid_amount: valor }); return o; };
  m.pagarCartao = (referencia, valor, extra = {}) => { const t = m.agora(), p = { id: 1e9 + m.pagamentos.size, external_reference: referencia, status: 'approved', status_detail: 'accredited', payment_type_id: 'credit_card', currency_id: 'BRL', transaction_amount: valor, transaction_amount_refunded: 0, date_created: t, date_approved: t, date_last_updated: t, ...extra }; m.pagamentos.set(String(p.id), p); return p; };
  return m;
}

/** O D1 de mentira: as mesmas chamadas, sobre o SQLite do Node. */
export function bancoLocal(sql) {
  const prepare = (q, v = []) => ({
    bind: (...x) => prepare(q, x.map((y) => (y instanceof ArrayBuffer ? new Uint8Array(y) : y))),
    first: async () => sql.prepare(q).get(...v) ?? null,
    all: async () => ({ results: sql.prepare(q).all(...v) }),
    run: async () => sql.prepare(q).run(...v),
    agora: () => sql.prepare(q).run(...v),
  });
  // sem await no meio: outro pedido nao pode entrar na transacao, como no D1
  return { prepare, batch: async (l) => { sql.exec('BEGIN'); try { for (const x of l) x.agora(); sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
}

export function ligarServidor({ pagamento = false } = {}) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(raiz + 'esquema.sql', 'utf8'));
  sql.prepare('INSERT INTO lojas (slug, chave_hash, nome, vendedora, pagar_online) VALUES (?, ?, ?, ?, ?)').run(SLUG, createHash('sha256').update(CHAVE).digest('hex'), 'Loja da Joana', 'Joana', pagamento ? 1 : 0);
  const BD = bancoLocal(sql);
  const ASSETS = { fetch: async (r) => { const f = raiz + 'loja' + new URL(r.url).pathname; return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': TIPOS[extname(f)] || 'text/plain' } }) : new Response('', { status: 404 }); } };
  const env = { BD, ASSETS };
  const pedir = (caminho, { metodo = 'GET', corpo, chave, ip = '1.1.1.1', cabecalhos = {} } = {}) => servidor.fetch(new Request('https://loja.teste' + caminho, {
    method: metodo, body: corpo == null ? undefined : corpo instanceof Uint8Array ? corpo : JSON.stringify(corpo),
    headers: { 'cf-connecting-ip': ip, ...(chave ? { authorization: `Bearer ${chave === true ? `${SLUG}.${CHAVE}` : chave}` } : {}), ...cabecalhos },
  }), env);
  const s = { sql, env, pedir, fetch: (r) => servidor.fetch(r, env) };
  if (!pagamento) return s;

  const mp = s.mp = mercadoPago();
  Object.assign(env, { MP_TOKEN, MP_ASSINATURA, MP_LOJA: SLUG, MP_BUSCAR: mp.buscar });
  /** Manda o aviso assinado, como o Mercado Pago. */
  s.avisar = (tipo, id, { segredo = MP_ASSINATURA, assinado = id } = {}) => {
    const ts = String(Date.now()), rid = randomBytes(8).toString('hex');
    const v1 = createHmac('sha256', segredo).update(`id:${String(assinado).toLowerCase()};request-id:${rid};ts:${ts};`).digest('hex');
    return pedir(`/v1/avisos/mercadopago?data.id=${id}&type=${tipo}`, { metodo: 'POST', corpo: { type: tipo, data: { id: String(id) } }, cabecalhos: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': rid } });
  };
  s.cobranca = (pedidoId, forma) => sql.prepare('SELECT * FROM cobrancas WHERE pedido = ? AND forma = ? ORDER BY criada DESC, rowid DESC').get(pedidoId, forma);
  /** Finge que a cliente pagou. Se ela ainda nao gerou a cobranca, gera agora. */
  s.pagar = async (pedidoId, forma = 'pix') => {
    if (!s.cobranca(pedidoId, forma)?.recurso) {
      const r = await pedir(`/v1/acompanhar/${pedidoId}/${forma}`, { metodo: 'POST', corpo: forma === 'pix' ? { email: 'cliente@exemplo.com' } : {} });
      if (r.status !== 200) throw new Error(`nao deu para cobrar: ${r.status} ${await r.text()}`);
    }
    const c = s.cobranca(pedidoId, forma);
    if (forma === 'pix') { mp.pagarOrder(mp.orders.get(c.recurso)); return s.avisar('order', c.recurso); }
    return s.avisar('payment', mp.pagarCartao(c.id, c.valor / 100).id);
  };
  /** Finge que a vendedora devolveu tudo que este pedido recebeu. */
  s.devolver = async (pedidoId) => {
    let r;
    for (const { recurso } of sql.prepare("SELECT recurso FROM pagamentos WHERE pedido = ? AND estado <> 'devolvido'").all(pedidoId)) {
      const [forma, id] = recurso.split(':');
      if (forma === 'pix') Object.assign(mp.orders.get(id), { status: 'refunded', status_detail: 'refunded', last_updated_date: mp.agora() });
      else { const p = mp.pagamentos.get(id); Object.assign(p, { status: 'refunded', status_detail: 'refunded', transaction_amount_refunded: p.transaction_amount, date_last_updated: mp.agora() }); }
      r = await s.avisar(forma === 'pix' ? 'order' : 'payment', id);
    }
    return r;
  };
  return s;
}

/** O servidor do backup online, com uma copia vazia. codigo: o que ela cola no app. */
export function ligarBackup() {
  const sql = new DatabaseSync(':memory:'), chave = 'cd'.repeat(32);
  sql.exec(readFileSync(new URL('../servidor-backup/esquema.sql', import.meta.url), 'utf8'));
  sql.prepare('INSERT INTO copias (id, chave_hash, nome) VALUES (?, ?, ?)').run('joana-1', createHash('sha256').update(chave).digest('hex'), 'Joana');
  const env = { BD: bancoLocal(sql) };
  return { sql, env, codigo: `https://backup.teste/#joana-1.${chave}`, fetch: (r) => servidorBackup.fetch(r, env) };
}
