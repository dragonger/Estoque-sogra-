// Tela "Quem chamar para repor". Regras em clientes.js. O app so abre o WhatsApp: quem envia e ela.
import { linkZap, quemRepor, textoRepor } from './clientes.js';
import { chaveTelefone } from './pedidos.js';

/** d: apoio de tela que vem de app.js. Acrescenta a tela em T e acoes em A. */
export function ligarClientes(d) {
  const { T, A, I, h, cliente, clientes, produtos, operacoes, inicial, diaCurto, topo, tentar, gravar, desenhar, rota } = d;

  function item({ cliente: c, produto, data, abriu }) {
    return h`<div class="chamar"><button type="button" class="rg" data-ir="cliente/${c.id}">${inicial(c)}<span class="info"><b class="t">${c.nome}</b><small>${produto}, comprado em ${diaCurto(data)}</small>${abriu ? h`<small class="abriu">abriu conversa em ${diaCurto(abriu)}</small>` : ''}</span>${I.seta}</button>
      ${chaveTelefone(c.telefone) ? '' : h`<p><small>Sem telefone com DDD: você escolhe o contato no WhatsApp.</small></p>`}
      <a class="bt cheio" target="_blank" rel="noopener" data-a="abriuConversa" data-id="${c.id}" aria-label="Chamar ${c.nome} no WhatsApp" href="${linkZap(c.telefone, textoRepor(c.nome, produto))}">${I.zap}Chamar no WhatsApp</a></div>`;
  }

  T.repor = () => {
    const l = quemRepor({ clientes: clientes(), operacoes: operacoes(), produtos: produtos() });
    return h`<div class="pg">${topo('Quem chamar para repor')}${l.length
      ? h`<p><small>Compraram creme ou perfume entre 1 e 6 meses atrás. A compra mais antiga vem primeiro.</small></p>${l.map(item)}`
      : h`<p class="vazio">Ninguém para chamar agora.</p><p>Aqui aparece quem comprou creme ou perfume entre 1 e 6 meses atrás. Na venda, marque a cliente para ela entrar na lista.</p>`}</div>`;
  };

  // sem preventDefault: o link abre no mesmo toque e a gravacao vem depois
  A.abriuConversa = ({ id }) => {
    const c = cliente(id);
    if (!c) return;
    tentar(async () => {
      await gravar({ clientes: [{ ...c, abriuConversa: new Date().toISOString() }] });
      if (rota() === 'repor') desenhar(true);
    });
  };
}
