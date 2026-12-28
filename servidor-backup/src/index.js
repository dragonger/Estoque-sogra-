// Servidor do backup online. Sem bibliotecas: Cloudflare Workers + D1. Especificacao em ../CONTRATO.md.
//
// O celular manda e o servidor guarda. Um envio entra inteiro ou nao entra. Repetido, atrasado ou de outro celular nao estraga nada.
import { Erro, exigir, json, sha, sorteio, objeto, corpo, tipoFoto, CORS, SEGURANCA } from '../../servidor/src/comum.js';

const TIPOS = ['produtos', 'clientes', 'operacoes', 'kits', 'pedidos', 'config', 'fotos'];
const CONFIGS = ['tipos', 'marcas', 'tiposSeparados'];       // nunca a chave da loja
// o plano gratuito da 10 ms de processador por chamada: envios pequenos. So um registro grande, sozinho, passa de MAX_ENVIO
const MAX_ENVIO = 150000, MAX_REGISTRO = 400000, MAX_CORPO = 420000, MAX_MUDANCAS = 100, MAX_FOTO = 900000;
const POR_PAGINA = 100, BYTES_PAGINA = 500000, FALTAM = 100;
const DIAS = 30; // sem export: a Cloudflare so aceita funcoes exportadas neste arquivo
const HASH = /^[0-9a-f]{64}$/, APARELHO = /^[0-9a-f]{32}$/;
const DIA = 86400000;

async function entrar(bd, req) {
  const m = /^Bearer ([a-z0-9-]{3,60})\.([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
  exigir(m, 401, 'chave');
  const c = await bd.prepare('SELECT * FROM copias WHERE id = ? AND chave_hash = ?').bind(m[1], await sha(m[2])).first();
  exigir(c, 401, 'chave');
  return c;
}
const ler = (b) => { try { return objeto(JSON.parse(new TextDecoder().decode(b))); } catch (e) { if (e instanceof Erro) throw e; throw new Erro(400, 'dados'); } };

/** Fotos que o celular ainda precisa mandar. */
async function faltam(bd, copia) {
  const { results } = await bd.prepare(`SELECT DISTINCT json_extract(dados, '$.hash') AS hash FROM registros
    WHERE copia = ?1 AND tipo = 'fotos' AND dados IS NOT NULL AND json_extract(dados, '$.hash') NOT IN (SELECT hash FROM imagens WHERE copia = ?1) LIMIT ${FALTAM}`).bind(copia).all();
  return results.map((r) => r.hash);
}

async function situacao(bd, c) {
  // um ponto por dia (de Brasilia): o ultimo envio completo daquele dia. E o que valia antes de cada troca grande
  const { results } = await bd.prepare(`SELECT seq, quando FROM envios WHERE copia = ?1 AND completo = 1
    AND (guardar = 1 OR seq IN (SELECT MAX(seq) FROM envios WHERE copia = ?1 AND completo = 1 GROUP BY date(quando, '-3 hours'))) ORDER BY seq DESC`).bind(c.id).all();
  // o primeiro envio parou no meio: melhor do que nada, se aquele celular quebrou
  const parcial = results.length ? null : await bd.prepare('SELECT seq, quando FROM envios WHERE copia = ? ORDER BY seq DESC LIMIT 1').bind(c.id).first();
  return json({ nome: c.nome, aparelho: c.aparelho, aparelhoNome: c.aparelho_nome, numero: c.numero, resumo: c.resumo, seq: c.seq, pontos: results, parcial, faltam: await faltam(bd, c.id) });
}

async function trocarAparelho(bd, req, c) {
  const v = ler(await corpo(req, 1000)), de = v.de ?? null, nome = typeof v.nome === 'string' ? v.nome.trim().slice(0, 60) : '';
  exigir(typeof v.aparelho === 'string' && APARELHO.test(v.aparelho) && Number.isSafeInteger(v.seq), 400, 'dados');
  // a resposta anterior se perdeu
  if (c.aparelho === v.aparelho) return json({ ok: true, numero: c.numero });
  // seq: o que ele viu ao baixar. Se o outro celular enviou algo depois disso, precisa baixar de novo.
  // numero nao volta a zero: um envio antigo preso na rede continua atrasado
  const r = await bd.prepare('UPDATE copias SET aparelho = ?, aparelho_nome = ?, resumo = NULL WHERE id = ? AND aparelho IS ? AND seq = ? RETURNING numero').bind(v.aparelho, nome, c.id, de, v.seq).first();
  if (!r) {
    const a = await bd.prepare('SELECT aparelho, aparelho_nome, numero, seq FROM copias WHERE id = ?').bind(c.id).first();
    if (a.aparelho === v.aparelho) return json({ ok: true, numero: a.numero });
    exigir(a.aparelho === de, 409, 'aparelho', { aparelho: a.aparelho, aparelhoNome: a.aparelho_nome });
    throw new Erro(409, 'mudou', { seq: a.seq });
  }
  return json({ ok: true, numero: r.numero });
}

async function conferirMudanca(m, vistos) {
  objeto(m);
  const { tipo, id, dados } = m, qual = { tipo: String(tipo).slice(0, 20), id: String(id).slice(0, 100) };
  const ok = (x, codigo = 'dados') => exigir(x, 400, codigo, qual);
  ok(TIPOS.includes(tipo) && typeof id === 'string' && id.length > 0 && id.length <= 100 && !/[\u0000-\u001f]/.test(id) && id.isWellFormed());
  ok(!vistos.has(tipo + '/' + id));
  vistos.add(tipo + '/' + id);
  if (tipo === 'config') ok(CONFIGS.includes(id));
  ok(dados !== undefined);
  if (dados === null) return [tipo, id, null, ''];
  if (tipo === 'fotos') ok(HASH.test(objeto(dados).hash) && Object.keys(dados).length === 1);
  else if (tipo !== 'config') ok(objeto(dados).id === id);
  const texto = JSON.stringify(dados);
  ok(new TextEncoder().encode(texto).length <= MAX_REGISTRO, 'grande');
  return [tipo, id, texto, await sha(texto)];
}

async function receber(bd, req, c, agora) {
  const bytes = await corpo(req, MAX_CORPO), v = ler(bytes);
  exigir(typeof v.aparelho === 'string' && APARELHO.test(v.aparelho) && Number.isSafeInteger(v.numero) && v.numero > 0 && typeof v.completo === 'boolean' && [undefined, true, false].includes(v.guardar), 400, 'dados');
  exigir(Array.isArray(v.mudancas) && v.mudancas.length <= MAX_MUDANCAS, 400, 'dados');
  exigir(bytes.length <= MAX_ENVIO || v.mudancas.length === 1, 413, 'grande');
  const vistos = new Set(), linhas = [];
  for (const m of v.mudancas) linhas.push(await conferirMudanca(m, vistos));
  const resumo = await sha(bytes), envio = sorteio(16), lista = JSON.stringify(linhas);
  // CROSS JOIN fixa a ordem no SQLite: parte das mudancas e busca cada registro pela chave, em vez de ler a tabela inteira
  // so a primeira linha decide; as outras valem se ela valeu (copias.envio e o sorteado agora)
  const NOVAS = "SELECT c.id AS copia, c.seq AS seq, json_extract(j.value, '$[0]') AS tipo, json_extract(j.value, '$[1]') AS id, json_extract(j.value, '$[2]') AS dados, json_extract(j.value, '$[3]') AS hash FROM copias c CROSS JOIN json_each(?1) j WHERE c.id = ?2 AND c.envio = ?3";
  await bd.batch([
    bd.prepare('UPDATE copias SET seq = seq + 1, numero = ?1, resumo = ?2, envio = ?3 WHERE id = ?4 AND aparelho = ?5 AND numero < ?1').bind(v.numero, resumo, envio, c.id, v.aparelho),
    bd.prepare('UPDATE envios SET guardar = 1 WHERE ?1 = 1 AND copia = ?2 AND seq = (SELECT MAX(seq) FROM envios WHERE copia = ?2 AND completo = 1) AND EXISTS (SELECT 1 FROM copias WHERE id = ?2 AND envio = ?3)').bind(v.guardar ? 1 : 0, c.id, envio),
    bd.prepare('INSERT INTO envios (copia, seq, quando, completo) SELECT id, seq, ?1, ?2 FROM copias WHERE id = ?3 AND envio = ?4').bind(agora.toISOString(), v.completo ? 1 : 0, c.id, envio),
    bd.prepare(`INSERT INTO anteriores (copia, tipo, id, dados, seq, ate) SELECT r.copia, r.tipo, r.id, r.dados, r.seq, n.seq FROM (${NOVAS}) n
      CROSS JOIN registros r ON r.copia = n.copia AND r.tipo = n.tipo AND r.id = n.id WHERE r.hash <> n.hash`).bind(lista, c.id, envio),
    bd.prepare(`INSERT INTO registros (copia, tipo, id, dados, hash, seq) SELECT copia, tipo, id, dados, hash, seq FROM (${NOVAS}) WHERE true
      ON CONFLICT (copia, tipo, id) DO UPDATE SET dados = excluded.dados, hash = excluded.hash, seq = excluded.seq WHERE registros.hash <> excluded.hash`).bind(lista, c.id, envio),
  ]);
  const a = await bd.prepare('SELECT aparelho, aparelho_nome, numero, resumo FROM copias WHERE id = ?').bind(c.id).first();
  exigir(a.aparelho === v.aparelho, 409, 'aparelho', { aparelho: a.aparelho, aparelhoNome: a.aparelho_nome });
  // repetido (a resposta se perdeu) tambem e sucesso; numero ja usado por outro conteudo, nao
  exigir(a.numero === v.numero && a.resumo === resumo, 409, 'numero', { numero: a.numero });
  return json({ ok: true, faltam: await faltam(bd, c.id) });
}

/** O que esta guardado agora, so com os resumos: o celular compara e manda a diferenca. */
async function resumos(bd, c, depois) {
  const [tipo, id] = lerCursor(depois);
  const { results } = await bd.prepare('SELECT tipo, id, hash FROM registros WHERE copia = ?1 AND dados IS NOT NULL AND (tipo, id) > (?2, ?3) ORDER BY tipo, id LIMIT 1000').bind(c.id, tipo, id).all();
  return json({ registros: results, depois: results.length === 1000 ? cursorDe(results.at(-1)) : null });
}
const cursorDe = (r) => `${r.tipo}/${r.id}`;
function lerCursor(t) { const i = t.indexOf('/'); exigir(t === '' || i > 0, 400, 'dados'); return t === '' ? ['', ''] : [t.slice(0, i), t.slice(i + 1)]; }

/** Tudo como estava em um envio completo. Uma pagina nao muda se chegar outro envio no meio. */
async function baixar(bd, c, pedido, depois) {
  exigir(/^\d{1,15}$/.test(pedido), 400, 'dados');
  const seq = Number(pedido), [tipo, id] = lerCursor(depois);
  exigir(await bd.prepare('SELECT 1 AS tem FROM envios WHERE copia = ?1 AND seq = ?2 AND (completo = 1 OR NOT EXISTS (SELECT 1 FROM envios WHERE copia = ?1 AND completo = 1))').bind(c.id, seq).first(), 404, 'ponto');
  const { results } = await bd.prepare(`SELECT tipo, id, dados FROM (
      SELECT tipo, id, dados FROM registros WHERE copia = ?1 AND seq <= ?2
      UNION ALL SELECT tipo, id, dados FROM anteriores WHERE copia = ?1 AND seq <= ?2 AND ate > ?2)
    WHERE dados IS NOT NULL AND (tipo, id) > (?3, ?4) ORDER BY tipo, id LIMIT ${POR_PAGINA}`).bind(c.id, seq, tipo, id).all();
  let n = 0, k = 0;
  while (k < results.length && (k === 0 || n + results[k].dados.length <= BYTES_PAGINA)) n += results[k++].dados.length;
  const vai = results.slice(0, k);
  return json({ registros: vai.map((r) => ({ tipo: r.tipo, id: r.id, dados: JSON.parse(r.dados) })), depois: k < results.length || k === POR_PAGINA ? cursorDe(vai.at(-1)) : null });
}

async function guardarImagem(bd, req, c, hash, agora) {
  const b = await corpo(req, MAX_FOTO), tipo = tipoFoto(b);
  exigir(tipo && await sha(b) === hash, 400, 'foto');
  await bd.prepare('INSERT OR IGNORE INTO imagens (copia, hash, tipo, dados, criada) VALUES (?, ?, ?, ?, ?)').bind(c.id, hash, tipo, b.buffer, agora.toISOString()).run();
  return json({ ok: true });
}
async function lerImagem(bd, c, hash) {
  const f = await bd.prepare('SELECT tipo, dados FROM imagens WHERE copia = ? AND hash = ?').bind(c.id, hash).first();
  exigir(f, 404, 'foto');
  return new Response(new Uint8Array(f.dados), { headers: { ...SEGURANCA, ...CORS, 'content-type': f.tipo, 'cache-control': 'no-store' } });
}

/** Esquece o que passou de 30 dias. O ultimo envio completo antes disso fica: sempre ha de onde recuperar. */
export async function limpar(bd, agora = new Date()) {
  const corte = new Date(+agora - DIAS * DIA).toISOString(), velha = new Date(+agora - 2 * DIA).toISOString();
  const { results } = await bd.prepare('SELECT copia, MAX(seq) AS seq FROM envios WHERE completo = 1 AND quando < ? GROUP BY copia').bind(corte).all();
  for (const { copia, seq } of results) {
    await bd.batch([
      bd.prepare('DELETE FROM envios WHERE copia = ? AND seq < ?').bind(copia, seq),
      bd.prepare('DELETE FROM anteriores WHERE copia = ? AND ate <= ?').bind(copia, seq),
      bd.prepare('DELETE FROM registros WHERE copia = ? AND dados IS NULL AND seq <= ?').bind(copia, seq),
    ]);
  }
  // imagem que nenhum produto usa, nem usava nos ultimos 30 dias
  const USADAS = (tabela) => `SELECT json_extract(dados, '$.hash') FROM ${tabela} WHERE copia = ?1 AND tipo = 'fotos' AND dados IS NOT NULL`;
  const { results: todas } = await bd.prepare('SELECT id FROM copias').all();
  for (const { id } of todas) await bd.prepare(`DELETE FROM imagens WHERE copia = ?1 AND criada < ?2 AND hash NOT IN (${USADAS('registros')}) AND hash NOT IN (${USADAS('anteriores')})`).bind(id, velha).run();
}

async function rotear(req, env) {
  const { pathname, searchParams } = new URL(req.url), [v1, a, b, c] = pathname.split('/').slice(1), n = pathname.split('/').length - 1, m = req.method, bd = env.BD, agora = new Date();
  exigir(v1 === 'v1' && a === 'backup', 404, 'rota');
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const copia = await entrar(bd, req), depois = searchParams.get('depois') || '';
  if (n === 2 && m === 'GET') return await situacao(bd, copia);
  if (n === 3 && b === 'aparelho' && m === 'PUT') return await trocarAparelho(bd, req, copia);
  if (n === 3 && b === 'envio' && m === 'PUT') return await receber(bd, req, copia, agora);
  if (n === 3 && b === 'resumos' && m === 'GET') return await resumos(bd, copia, depois);
  if (n === 4 && b === 'pontos' && m === 'GET') return await baixar(bd, copia, c, depois);
  if (n === 4 && b === 'imagens' && HASH.test(c)) {
    if (m === 'PUT') return await guardarImagem(bd, req, copia, c, agora);
    if (m === 'GET') return await lerImagem(bd, copia, c);
  }
  throw new Erro(404, 'rota');
}

export default {
  async fetch(req, env) {
    try { return await rotear(req, env); } catch (e) {
      if (e instanceof Erro) return json({ erro: e.codigo, ...e.extra }, e.status);
      // so a mensagem: o corpo tem dados das clientes
      console.error('backup:', e.message);
      return json({ erro: 'servidor' }, 500);
    }
  },
  async scheduled(ev, env) { await limpar(env.BD); },
};
