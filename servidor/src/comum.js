// Pecas usadas pelo servidor da loja e pelo do backup: erros, respostas e leitura do que chega.
export class Erro extends Error { constructor(status, codigo, extra = {}) { super(codigo); Object.assign(this, { status, codigo, extra }); } }
export const exigir = (ok, status, codigo, extra) => { if (!ok) throw new Erro(status, codigo, extra); };

export const SEGURANCA = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-robots-tag': 'noindex',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
// a entrada e por chave no cabecalho, nunca por cookie: liberar outras origens nao da acesso a ninguem
export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, POST', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' };
export const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEGURANCA, ...CORS } });

export const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sha = async (v) => hex(await crypto.subtle.digest('SHA-256', typeof v === 'string' ? new TextEncoder().encode(v) : v));
export const sorteio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

export const objeto = (v) => { exigir(v && typeof v === 'object' && !Array.isArray(v), 400, 'dados'); return v; };
/** Le o corpo sem confiar no content-length. */
export async function corpo(req, max) {
  exigir(Number(req.headers.get('content-length') || 0) <= max, 413, 'grande');
  const partes = []; let n = 0;
  if (req.body) for await (const p of req.body) { n += p.length; exigir(n <= max, 413, 'grande'); partes.push(p); }
  const b = new Uint8Array(n); let i = 0;
  for (const p of partes) { b.set(p, i); i += p.length; }
  return b;
}
export async function corpoJson(req, max) {
  let v;
  try { v = JSON.parse(new TextDecoder().decode(await corpo(req, max))); } catch (e) { if (e instanceof Erro) throw e; throw new Erro(400, 'dados'); }
  return objeto(v);
}
/** Pelos primeiros bytes, nunca pelo nome ou cabecalho. */
export function tipoFoto(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
