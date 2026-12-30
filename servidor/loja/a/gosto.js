// Regras das prateleiras da conta. Puras: sem tela, sem servidor, testadas no Node.
export const POR_PRATELEIRA = 6;

export const refDe = (x) => `${x.t}:${x.id}`;
export const tipoDe = (x) => (x.t === 'k' ? 'Kits' : x.tipo);
const modeloDe = (x) => x.modelo?.id ? `m:${x.modelo.id}` : refDe(x);

/** Um cartao por modelo: fica a primeira opcao que aparecer. */
function umPorModelo(itens, fora = new Set()) {
  const vistos = new Set(fora);
  return itens.filter((x) => !vistos.has(modeloDe(x)) && vistos.add(modeloDe(x)));
}

/** Pecas de pedidos entregues que ainda estao na vitrine, da compra mais recente. `pedidos` vem do mais novo ao mais antigo. */
export function comprarDeNovo(itens, pedidos, max = POR_PRATELEIRA) {
  const vitrine = new Map(itens.map((x) => [refDe(x), x]));
  const achadas = pedidos.filter((p) => p.estado === 'entregue')
    .flatMap((p) => p.itens.filter((i) => i.aprovada !== 0).map((i) => vitrine.get(refDe(i))))
    .filter(Boolean);
  return umPorModelo(achadas).slice(0, max);
}

/** Favoritos que estao na vitrine, do ultimo guardado para o primeiro. */
export function favoritas(itens, favoritos, max = POR_PRATELEIRA) {
  const vitrine = new Map(itens.map((x) => [refDe(x), x]));
  return umPorModelo([...favoritos].reverse().map((r) => vitrine.get(r)).filter(Boolean)).slice(0, max);
}

/**
 * Para voce: pontua por tipo e marca do que ela pediu, do que favoritou e dos tipos marcados.
 * Fica de fora o que ja esta em "Comprar de novo" e o que ja e favorito (tem prateleira propria).
 * Sem sinal, nao mostra nada. Empate mantem a ordem da vitrine.
 */
export function paraVoce(itens, { pedidos = [], favoritos = [], gostos = [] } = {}, max = POR_PRATELEIRA) {
  const vitrine = new Map(itens.map((x) => [refDe(x), x]));
  const sinais = (lista) => ({
    tipos: new Set(lista.map((i) => tipoDe(vitrine.get(refDe(i)) || i)).filter(Boolean)),
    marcas: new Set(lista.map((i) => vitrine.get(refDe(i))?.marca).filter(Boolean)),
  });
  const pediu = sinais(pedidos.filter((p) => p.estado !== 'cancelado').flatMap((p) => p.itens));
  const gostou = sinais(favoritos.map((r) => vitrine.get(r)).filter(Boolean));
  const marcados = new Set(gostos);
  const pontos = (x) => {
    const t = tipoDe(x);
    return (marcados.has(t) ? 3 : 0) + (gostou.tipos.has(t) ? 2 : 0) + (pediu.tipos.has(t) ? 2 : 0)
      + (gostou.marcas.has(x.marca) ? 1 : 0) + (pediu.marcas.has(x.marca) ? 1 : 0);
  };
  const fora = new Set([...comprarDeNovo(itens, pedidos, Infinity), ...favoritos.map((r) => vitrine.get(r)).filter(Boolean)].map(modeloDe));
  const ordenadas = itens.map((x) => ({ x, n: pontos(x) })).filter((p) => p.n > 0).sort((a, b) => b.n - a.n).map((p) => p.x);
  return umPorModelo(ordenadas, fora).slice(0, max);
}

/**
 * "Pedir de novo": a sacola passa a ter pelo menos o que o pedido tinha, no limite do que da hoje.
 * `maximo(ref)` diz quanto a loja deixa pedir. Tocar duas vezes nao dobra.
 */
export function deNovo(pedido, sacola, itens, maximo, linhas = 40) {
  const vitrine = new Map(itens.map((x) => [refDe(x), x]));
  const nova = sacola.map((l) => ({ ...l })), faltou = [];
  let pos = 0;
  for (const i of pedido.itens) {
    const ref = refDe(i), x = vitrine.get(ref), quer = i.aprovada || i.qtd;
    let l = nova.find((y) => refDe(y) === ref);
    const da = x && (l || nova.length < linhas) ? Math.min(quer, maximo(ref)) : 0;
    if (da > 0) {
      pos++;
      if (!l) nova.push(l = { t: x.t, id: x.id, qtd: 0, preco: x.preco, nome: x.nome, tipo: x.tipo, desenho: x.desenho });
      l.qtd = Math.max(l.qtd, da);
    }
    if (da < quer) faltou.push({ nome: x?.nome || i.nome, quer, da });
  }
  return { sacola: nova, postas: pos, faltou };
}

/** Une listas sem repetir, ficando com as ultimas `max`. */
export const unir = (a, b, max) => [...new Set([...a, ...b])].slice(-max);
