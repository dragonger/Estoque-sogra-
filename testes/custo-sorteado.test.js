// Sequencias sorteadas (semente fixa) de compra, venda, kit, perda, devolucoes e desfazer,
// conferidas contra um modelo simples: uma lista de pecas, cada uma com custo, validade e entrada.
// Em todo passo: o que entrou = vendido + perdas + uso + devolvido ao fornecedor + estoque.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../www/js/nucleo.js';

function sorteio(semente) {
  let s = semente;
  return (n) => { s = (s * 48271) % 2147483647; return s % n; };
}
// na ordem de saida: validade, depois a entrada (d e um numero que so cresce)
const chave = (u) => u.v || '9999';
const ordenar = (pecas) => pecas.sort((a, b) => chave(a).localeCompare(chave(b)) || a.d - b.d);
const soma = (l) => l.reduce((s, u) => s + u.c, 0);
const ENTRAM = ['compra', 'devolucao_cliente', 'ajuste_mais'], SAEM = ['venda', 'perda', 'uso', 'devolucao', 'ajuste_menos'];

function rodar(semente, passos) {
  const r = sorteio(semente);
  const INICIAL = 1000, CUSTOS = [800, 1000, 1001, 1500], VALIDADES = [null, null, '2027-01', '2027-06'];
  const IDS = ['c', 'd'], KIT = { id: 'k', nome: 'Kit', preco: 5000, itens: [{ produtoId: 'c', qtd: 1 }, { produtoId: 'd', qtd: 2 }] };
  const m = new Map(IDS.map((id) => [id, { id, nome: id, preco: 3000, custo: INICIAL, lotes: [{ validade: null, qtd: 3 }] }]));
  const g = (i) => m.get(i);
  const est = Object.fromEntries(IDS.map((id) => [id, { pecas: [0, 1, 2].map(() => ({ c: INICIAL, v: null, d: 0 })), custo: INICIAL, dono: null }]));
  const ops = [], modelo = [], rastro = [];
  let relogio = 0, entrada = 0, desfeitas = 0;
  // o relogio do celular as vezes volta
  const data = () => new Date(Date.UTC(2026, 0, 1) + (++relogio - (r(8) ? 0 : 30)) * 60000).toISOString();
  const onde = () => `semente ${semente}: ${rastro.join(' ')}`;

  const conferir = () => {
    let estoque = 0;
    for (const id of IDS) {
      const p = m.get(id), e = est[id];
      assert.equal(N.estoque(p), e.pecas.length, onde());
      assert.equal(p.custo, e.custo, onde());
      assert.equal(N.custoEstoque(p), soma(e.pecas), onde());
      assert.deepEqual(N.lotesEmOrdem(p).flatMap((l) => Array(l.qtd).fill(`${l.validade} ${N.custoLote(l, p)}`)), e.pecas.map((u) => `${u.v} ${u.c}`), onde());
      for (const l of p.lotes) assert.ok(l.qtd > 0 && Number.isInteger(l.custo ?? 0));
      estoque += N.custoEstoque(p);
    }
    const total = (motivos) => ops.filter((o) => !o.desfeita && motivos.includes(o.motivo))
      .reduce((s, o) => s + o.itens.reduce((t, i) => t + N.custoDoItem(i, m.get(i.produtoId)), 0), 0);
    assert.equal(IDS.length * 3 * INICIAL + total(ENTRAM), total(['venda']) + total(['perda']) + total(['uso']) + total(['devolucao']) + total(['ajuste_menos']) + estoque, onde());
  };
  const gravar = (res) => res.produtos.forEach((p) => m.set(p.id, p));

  const desfazer = () => {
    const vivas = modelo.filter((x) => !x.desfeita);
    if (!vivas.length) return;
    const x = vivas[r(vivas.length)], op = ops[x.k];
    rastro.push(`desfazer#${x.k}`);
    if (op.tipo === 'entrada') {
      const sairam = x.linhas.reduce((s, l) => s + l.pecas.length - est[l.id].pecas.filter((u) => u.d === l.d).length, 0);
      if (sairam) {
        assert.throws(() => N.desfazer(op, g, ops), new RegExp(`^Error: ${sairam} peças? d`), onde());
        return;
      }
      for (const l of x.linhas) est[l.id].pecas = est[l.id].pecas.filter((u) => u.d !== l.d);
      // quem mudou o custo devolve o de antes; quem nao e mais o dono passa o de antes adiante
      for (const l of x.linhas.filter((y) => y.mudou)) {
        const e = est[l.id];
        if (e.dono === x.k) { e.custo = l.mudou.antes; e.dono = l.mudou.de; continue; }
        const seguinte = modelo.filter((y) => !y.desfeita && y !== x).flatMap((y) => y.linhas).find((y) => y.id === l.id && y.mudou?.de === x.k);
        if (seguinte) seguinte.mudou = { ...l.mudou };
      }
    } else for (const l of x.linhas) { est[l.id].pecas.push(...l.pecas.map((u) => ({ ...u }))); ordenar(est[l.id].pecas); }
    x.desfeita = true;
    desfeitas++;
    const res = N.desfazer(op, g, ops);
    gravar(res);
    ops[x.k] = res.operacao;
    for (const o of res.ajustadas) ops[ops.findIndex((y) => y.id === o.id)] = o;
  };

  const sair = (id, qtd) => ({ id, pecas: est[id].pecas.splice(0, qtd) });
  const registrar = (motivo, quem, linhas, pedido) => {
    const res = N.aplicar({ motivo, cliente: quem ? { id: quem, nome: quem } : null, data: data(), ...pedido }, g, ops);
    gravar(res);
    ops.push(res.operacao);
    modelo.push({ k: modelo.length, motivo, quem, linhas });
    res.operacao.itens.forEach((i, n) => assert.equal(N.custoDoItem(i, m.get(i.produtoId)), soma(linhas[n].pecas), onde()));
  };

  for (let n = 0; n < passos; n++) {
    const tipo = ['compra', 'compra', 'compra', 'venda', 'venda', 'kit', 'perda', 'uso', 'devolucao', 'devolucao_cliente', 'desfazer', 'desfazer', 'desfazer', 'ajuste_mais', 'ajuste_menos'][r(15)];
    const id = IDS[r(2)], qtd = 1 + r(4), validade = VALIDADES[r(4)];
    const quem = ['venda', 'kit', 'devolucao_cliente'].includes(tipo) ? ['r', 'l', null][r(3)] : null;
    if (tipo === 'desfazer') desfazer();
    else if (tipo === 'kit') {
      if (est.c.pecas.length < 1 || est.d.pecas.length < 2) continue;
      rastro.push(`kit(${quem})`);
      const pedido = N.abrirKits([{ kitId: 'k', qtd: 1, valor: 5000 }], () => KIT, g);
      const linhas = pedido.itens.map((i) => sair(i.produtoId, i.qtd));
      registrar('venda', quem, linhas, pedido);
    } else if (SAEM.includes(tipo)) {
      if (est[id].pecas.length < qtd) continue;
      rastro.push(`${tipo}(${id},${qtd},${quem})`);
      registrar(tipo, quem, [sair(id, qtd)], { itens: [{ produtoId: id, qtd }] });
    } else {
      const e = est[id], valor = tipo === 'compra' && r(4) ? CUSTOS[r(4)] : null;
      rastro.push(`${tipo}(${id},${qtd},${valor},${validade},${quem})`);
      let costs = [];
      // o que ela ja levou e nao devolveu, a partir da venda mais recente
      if (tipo === 'devolucao_cliente' && quem) {
        const fila = [];
        // pela data da movimentacao, a do celular
        for (const x of modelo.filter((y) => !y.desfeita && y.quem === quem).sort((a, b) => ops[a.k].data.localeCompare(ops[b.k].data))) for (const l of x.linhas.filter((y) => y.id === id)) {
          if (x.motivo === 'venda') fila.push(...l.pecas.map((u) => u.c)); else fila.splice(Math.max(0, fila.length - l.pecas.length));
        }
        costs = fila.splice(Math.max(0, fila.length - qtd));
      }
      while (costs.length < qtd) costs.push(valor ?? e.custo);
      const d = ++entrada, linha = { id, d, pecas: costs.map((c) => ({ c, v: validade, d })) };
      e.pecas.push(...linha.pecas.map((u) => ({ ...u })));
      ordenar(e.pecas);
      if (valor != null) { linha.mudou = { antes: e.custo, de: e.dono }; e.custo = valor; e.dono = modelo.length; }
      registrar(tipo, quem, [linha], { itens: [{ produtoId: id, qtd, validade, valor }] });
    }
    conferir();
  }
  return desfeitas;
}

test('400 sequencias sorteadas: estoque, custo de cada peca, custo do produto e o fechamento', () => {
  let desfeitas = 0;
  for (let s = 1; s <= 400; s++) desfeitas += rodar(s * 7919, 60);
  assert.ok(desfeitas > 1000);
});
