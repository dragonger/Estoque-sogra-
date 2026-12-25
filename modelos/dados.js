// Dados de exemplo e regras simples, iguais nos tres modelos. Dinheiro em centavos. Nada e salvo: recarregar volta ao comeco.
(() => {
  const P = (id, nome, marca, tipo, desenho, preco, custo, qtd, extra = {}) => ({ id, nome, marca, tipo, desenho, preco, custo, qtd, minimo: 1, validade: null, codigo: '78910000000' + id.slice(1).padStart(2, '0'), ...extra });
  const produtos = [
    P('p1', 'Creme para mãos', 'Avon', 'Cremes', 'creme', 2590, 1300, 12, { validade: '2027-03' }),
    P('p2', 'Kaiak Masculino 100ml', 'Natura', 'Perfumes', 'perfume', 15990, 9800, 4),
    P('p3', 'Colar coração', 'Bravanel', 'Semijoias', 'colar', 8990, 3500, 6),
    P('p4', 'Batom vermelho', 'Avon', 'Maquiagem', 'batom', 1990, 900, 8),
    P('p5', 'Brinco argola pequena', 'Bravanel', 'Semijoias', 'brinco', 5990, 2200, 1),
    P('p6', 'Anel solitário', 'Bravanel', 'Joias', 'anel', 7990, 3100, 3),
    P('p7', 'Hidratante de castanha 400ml', 'Natura', 'Cremes', 'creme', 7490, 4300, 5, { validade: '2027-01' }),
    P('p8', 'Essencial Feminino 50ml', 'Natura', 'Perfumes', 'perfume', 18990, 11900, 2),
    P('p9', 'Pulseira berloque', 'Bravanel', 'Semijoias', 'colar', 6990, 2700, 0),
    P('p10', 'Creme facial noite', 'Avon', 'Cremes', 'creme', 4990, 2500, 7, { validade: '2027-08' }),
    P('p11', 'Gargantilha ponto de luz', 'Bravanel', 'Joias', 'colar', 12990, 5200, 2),
    P('p12', 'Rímel à prova d\u2019água', 'Avon', 'Maquiagem', 'batom', 3490, null, 9),
  ];
  const kits = [
    { id: 'k1', nome: 'Kit Dia das Mães', preco: 21900, itens: [{ id: 'p2', qtd: 1 }, { id: 'p1', qtd: 2 }] },
    { id: 'k2', nome: 'Kit Presente', preco: null, itens: [{ id: 'p3', qtd: 1 }, { id: 'p5', qtd: 1 }, { id: 'p4', qtd: 1 }] },
  ];
  const clientes = [
    { id: 'c1', nome: 'Joana Ribeiro', telefone: '' }, { id: 'c2', nome: 'Maria das Dores', telefone: '' },
    { id: 'c3', nome: 'Cida Lopes', telefone: '' }, { id: 'c4', nome: 'Rosângela Prado', telefone: '' }, { id: 'c5', nome: 'Tereza Nunes', telefone: '' },
  ];
  const dia = (n, h = 14, m = 20) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, m, 0, 0); return d; };
  // linhas: { nome, qtd, valor (de cada), itens: [{ id, qtd, custo }] }
  const L = (id, qtd, valor) => { const p = produtos.find((x) => x.id === id); return { id, nome: p.nome, qtd, valor: valor ?? p.preco, itens: [{ id, qtd, custo: p.custo }] }; };
  const LK = (id, qtd, valor) => { const k = kits.find((x) => x.id === id); return { id, nome: k.nome, qtd, valor, itens: k.itens.map((i) => ({ id: i.id, qtd: i.qtd * qtd, custo: produtos.find((p) => p.id === i.id).custo })) }; };
  const op = (id, tipo, data, cliente, linhas) => ({ id, tipo, data, cliente, linhas, desfeita: false });
  const operacoes = [
    op('o1', 'venda', dia(0, 10, 15), 'c1', [L('p1', 2), L('p3', 1)]),
    op('o2', 'venda', dia(0, 9, 5), 'c3', [L('p4', 1)]),
    op('o3', 'venda', dia(1, 16, 40), 'c2', [LK('k1', 1, 21900)]),
    op('o4', 'entrada', dia(1, 11, 0), null, [L('p1', 10, 1300), L('p4', 6, 900)]),
    op('o5', 'venda', dia(3, 15, 30), 'c1', [L('p2', 1)]),
    op('o6', 'perda', dia(4, 9, 30), null, [L('p7', 1, 0)]),
    op('o7', 'venda', dia(6, 17, 10), 'c4', [L('p5', 1), L('p6', 1)]),
    op('o8', 'venda', dia(9, 13, 0), 'c5', [L('p7', 2), L('p4', 2)]),
    op('o9', 'venda', dia(34, 13, 0), 'c2', [L('p8', 1), L('p1', 1)]),
    op('o10', 'venda', dia(38, 10, 0), 'c1', [L('p11', 1)]),
    op('o11', 'venda', dia(66, 10, 0), 'c4', [L('p2', 1), L('p3', 2)]),
    op('o12', 'venda', dia(98, 10, 0), 'c3', [L('p10', 2)]),
  ];
  // de manha cedo, as vendas de hoje nao podem ficar no futuro: vao para minutos atras, sem sair do dia
  const agora = Date.now(), meiaNoite = new Date().setHours(0, 0, 0, 0);
  operacoes.forEach((o, i) => { if (o.data > agora) o.data = new Date(Math.max(meiaNoite, agora - (i + 1) * 6e4)); });
  const D = { produtos, kits, clientes, operacoes };
  D.produto = (id) => produtos.find((p) => p.id === id);
  D.kit = (id) => kits.find((k) => k.id === id);
  D.cliente = (id) => clientes.find((c) => c.id === id);
  D.reais = (c) => 'R$\u00a0' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  D.lerReais = (t) => { const s = String(t).replace(/[^\d,]/g, '').replace(',', '.'); return s && !isNaN(s) ? Math.round(Number(s) * 100) : null; };
  D.esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  D.busca = (lista, t) => { const n = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const q = n(t).split(/\s+/).filter(Boolean); return lista.filter((x) => { const alvo = n([x.nome, x.marca, x.tipo, x.codigo].filter(Boolean).join(' ')); return q.every((w) => alvo.includes(w)); }); };
  D.precoKit = (k) => k.preco ?? k.itens.reduce((s, i) => s + D.produto(i.id).preco * i.qtd, 0);
  D.daParaMontar = (k) => Math.min(...k.itens.map((i) => Math.floor(D.produto(i.id).qtd / i.qtd)));
  D.total = (o) => o.linhas.reduce((s, l) => s + l.valor * l.qtd, 0);
  D.linhaProduto = L; D.linhaKit = LK;
  /** Vende, da entrada ou registra perda. linhas vem de D.linhaProduto / D.linhaKit. Devolve a operacao. */
  D.registrar = (tipo, linhas, cliente = null) => {
    const s = tipo === 'entrada' ? 1 : -1;
    for (const l of linhas) for (const i of l.itens) { const p = D.produto(i.id); p.qtd = Math.max(0, p.qtd + s * i.qtd); }
    const o = op('n' + Date.now(), tipo, new Date(), cliente, linhas); operacoes.unshift(o); return o;
  };
  D.desfazer = (o) => { if (o.desfeita) return; const s = o.tipo === 'entrada' ? -1 : 1; for (const l of o.linhas) for (const i of l.itens) { const p = D.produto(i.id); p.qtd = Math.max(0, p.qtd + s * i.qtd); } o.desfeita = true; };
  /** Conta de um mes: 0 = atual, 1 = anterior... */
  D.mes = (atras = 0) => {
    const h = new Date(), ini = new Date(h.getFullYear(), h.getMonth() - atras, 1), fim = new Date(h.getFullYear(), h.getMonth() - atras + 1, 1);
    const ops = operacoes.filter((o) => !o.desfeita && o.data >= ini && o.data < fim);
    const r = { ini, nome: ini.toLocaleDateString('pt-BR', { month: 'long' }), vendas: 0, vendido: 0, custo: 0, perdas: 0, semCusto: new Set() }, prods = new Map(), clis = new Map();
    for (const o of ops) {
      const custo = o.linhas.flatMap((l) => l.itens).reduce((s, i) => s + (i.custo || 0) * i.qtd, 0);
      if (o.tipo === 'perda') r.perdas += custo;
      if (o.tipo !== 'venda') continue;
      r.vendas++; r.vendido += D.total(o); r.custo += custo;
      for (const i of o.linhas.flatMap((l) => l.itens)) { prods.set(i.id, (prods.get(i.id) || 0) + i.qtd); if (i.custo == null) r.semCusto.add(i.id); }
      if (o.cliente) { const c = clis.get(o.cliente) || { compras: 0, total: 0 }; c.compras++; c.total += D.total(o); clis.set(o.cliente, c); }
    }
    r.lucro = r.vendido - r.custo - r.perdas;
    r.maisVendidos = [...prods].map(([id, qtd]) => ({ produto: D.produto(id), qtd })).sort((a, b) => b.qtd - a.qtd);
    r.quemComprou = [...clis].map(([id, c]) => ({ cliente: D.cliente(id), ...c })).sort((a, b) => b.total - a.total);
    return r;
  };
  D.avisos = () => ({ acabando: produtos.filter((p) => p.qtd <= p.minimo), vencendo: produtos.filter((p) => p.validade && (new Date(p.validade + '-28T12:00') - new Date()) / 864e5 <= 60) });
  D.novoId = (l) => l + Math.random().toString(36).slice(2, 8);
  window.D = D;
})();
