// Tela "Tipos de produto" e a folha de criar tipo, usada tambem no cadastro. Regras em tipos.js.
import * as Tp from './tipos.js';

/** d: apoio de tela que vem de app.js. Acrescenta a tela em T e acoes em A. */
export function ligarTipos(d) {
  const { T, A, I, h, $, dados, produtos, linha, miniP, plural, topo, folha, tentar, gravar, desenhar, avisar, verTipo } = d;

  const criados = () => dados.config.tipos || [];
  const todos = () => Tp.todosTipos(produtos(), criados());
  const quantos = (t) => produtos().filter((p) => p.categoria === t).length;

  // pede o nome e so fecha com um que sirva; devolve null se ela desistiu
  const pedirNome = (titulo, valor, botao, conferir, resto = '', rotulo = 'Nome do tipo', ex = 'Ex.: Bolsas') => folha(h`<h2>${titulo}</h2><form autocomplete="off" novalidate><div class="campo-f"><label>${rotulo}<input class="caixa" name="tipo" maxlength="${Tp.MAX_TIPO}" value="${valor}" placeholder="${ex}" aria-describedby="erroTipo"></label></div><p id="erroTipo" class="erro-tipo" role="alert"></p><div class="pilha"><button class="bt pri">${botao}</button>${resto}<button type="button" class="bt txt" data-v="">Cancelar</button></div></form>`,
    (el, fim) => {
      const campo = $('input', el), erro = $('#erroTipo', el);
      campo.oninput = () => { erro.textContent = ''; campo.classList.remove('errado'); };
      $('form', el).onsubmit = (e) => {
        e.preventDefault();
        const r = conferir(campo.value);
        if (!r.erro) return fim(r);
        erro.textContent = r.erro;
        campo.classList.add('errado');
        campo.focus();
      };
      campo.focus();
    });

  /** Cria e devolve o nome do tipo; se ja existe um igual, devolve o que existe. */
  async function criarTipo(sugestao = '') {
    const r = await pedirNome('Criar tipo', sugestao, 'Criar tipo', (v) => Tp.conferirTipo(v, todos()));
    if (!r) return null;
    if (r.igual) { avisar(`Você já tem o tipo ${r.igual}.`); return r.igual; }
    let certo = null;
    await tentar(async () => { await gravar({ config: { tipos: [...criados(), r.nome] } }); certo = r.nome; avisar(`Tipo ${r.nome} criado.`); });
    return certo;
  }

  T.tipos = () => {
    const l = todos(), padrao = l.filter((t) => Tp.TIPOS_PADRAO.includes(t)), dela = l.filter((t) => !Tp.TIPOS_PADRAO.includes(t));
    const item = (t, atr) => linha(atr, miniP({ id: 'tipo ' + t, nome: '', categoria: t }), t, quantos(t) ? plural(quantos(t), 'produto', 'produtos') : 'Nenhum produto', atr ? I.seta : '');
    return h`<div class="pg">${topo('Tipos de produto')}
      <h2>Criados por você</h2>
      ${dela.length ? h`<p><small>Toque para mudar o nome ou apagar.</small></p>${dela.map((t) => item(t, `data-a="mexerTipo" data-t="${d.esc(t)}"`))}` : h`<p>Nenhum ainda. Crie um para o que não cabe nos tipos abaixo, como bolsas ou velas.</p>`}
      <h2>Já vêm no aplicativo</h2>${padrao.map((t) => item(t, ''))}</div>`;
  };
  T.tipos.base = () => h`<button class="bt pri cheio" data-a="criarTipo">${I.mais}Criar tipo</button>`;

  A.criarTipo = async () => { if (await criarTipo()) desenhar(true); };

  A.mexerTipo = async ({ t: n }) => {
    const q = quantos(n);
    const r = await pedirNome('Mudar tipo', n, 'Salvar nome', (v) => {
      const c = Tp.conferirTipo(v, todos().filter((t) => t !== n));
      return c.igual ? { erro: `Você já tem o tipo ${c.igual}.` } : c;
    }, q ? h`<button type="button" class="bt" data-v="ver">${q === 1 ? 'Ver o produto' : `Ver os ${q} produtos`}</button><p><small>Para apagar este tipo, antes troque o tipo ${q === 1 ? 'desse produto' : 'desses produtos'}.</small></p>`
      : h`<button type="button" class="bt perigo" data-v="apagar">Apagar tipo</button>`);
    if (!r) return;
    if (r === 'ver') return verTipo(n);
    const antes = criados();
    if (r === 'apagar') return tentar(async () => {
      await gravar({ config: { tipos: antes.filter((t) => t !== n) } });
      desenhar(true);
      avisar(`Tipo ${n} apagado.`, 'Desfazer', () => tentar(async () => { await gravar({ config: { tipos: [...criados(), n] } }); desenhar(true); }));
    });
    if (r.nome === n) return;
    tentar(async () => {
      await gravar({ produtos: Tp.renomearTipo(produtos(), n, r.nome), config: { tipos: [...antes.filter((t) => t !== n), r.nome] } });
      desenhar(true);
      avisar(q ? `Agora é ${r.nome}, em ${plural(q, 'produto', 'produtos')}.` : `Agora é ${r.nome}.`);
    });
  };

  return { criarTipo, todos, pedirNome };
}
