// Tela do backup online: ligar, acompanhar, voltar a outro dia e desligar. Envio e recuperacao em copia.js.
import * as C from './copia.js';

/** c: apoio de tela que vem de app.js. Acrescenta T.copia e acoes em A. */
export function ligarTelaCopia(c) {
  const { T, A, I, h, $, dados, topo, avisar, perguntar, desenhar, vai, rota, apontar, plural, diaNome, hora } = c;
  // o que achou no servidor e ainda espera ela decidir; dias: a lista esta aberta; codigo: pedir outro codigo
  let visto = null, dias = false, codigo = false;
  const aqui = () => rota() === 'copia';
  const quando = (d) => `${diaNome(d) === 'Hoje' ? 'hoje' : diaNome(d) === 'Ontem' ? 'ontem' : new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })} às ${hora(d)}`;
  const bilhete = (cls, icone, forte, texto) => h`<div class="bilhete ${cls}">${icone}<div><b>${forte}</b> ${texto}</div></div>`;

  // ---------- como esta ----------
  function estado() {
    const b = C.copia(), { como, falta } = C.situacao, outro = b.outro && b.outro !== 'Celular' ? ` (${b.outro})` : '';
    if (b.parado === 'chave') return ['ruim', I.alerta, 'O backup parou.', 'O código deste celular não vale mais. Peça um código novo a quem montou o backup.'];
    if (b.parado === 'aparelho' && b.proprio) return ['ruim', I.alerta, 'O backup parou.', 'A internet caiu no meio da última troca. Escolha de novo o que vale.'];
    if (b.parado === 'aparelho') return ['ruim', I.alerta, 'O backup parou neste celular.', `Outro celular${outro} está enviando agora. O que você fizer aqui não vai para o backup.`];
    if (b.parado === 'antigo') return ['ruim', I.alerta, 'O backup parou.', 'O que está no backup é mais novo do que o que está neste celular. Escolha o que vale.'];
    if (b.parado === 'apagar') return ['ruim', I.alerta, 'O backup espera a sua resposta.', `${plural(b.apagar, 'registro que está', 'registros que estão')} no backup não ${b.apagar === 1 ? 'existe' : 'existem'} mais neste celular.`];
    const ruins = Object.keys(b.ruins || {}).length, ultimo = b.quando ? `Último envio completo: ${quando(b.quando)}.` : 'Ainda não terminou o primeiro envio.';
    if (como === 'semRede') return ['amarelo', I.sino, 'Sem internet.', `As mudanças ficam guardadas aqui e vão quando a internet voltar. ${ultimo}`];
    if (como === 'erro') return ['amarelo', I.alerta, 'O backup não respondeu.', `O aplicativo tenta de novo sozinho. ${ultimo}`];
    if (ruins) return ['ruim', I.alerta, `${plural(ruins, 'registro não coube', 'registros não couberam')} no backup.`, `O resto foi enviado, mas não dá para recuperar o dia de hoje. Avise quem montou o backup. ${ultimo}`];
    if (como === 'ok' && !falta && !b.comparar && !b.aberto && !b.fotos && b.conferido) return ['verde', I.certo, 'Tudo guardado.', ultimo.replace(' completo', '')];
    if (como === 'espera' && !b.comparar) return ['', I.sino, 'Há mudanças para enviar.', `Vão em alguns segundos. ${ultimo}`];
    if (como === 'enviando' || b.comparar || b.aberto || b.fotos || falta) return ['', I.sino, 'Enviando.', `${falta ? `Faltam ${plural(falta, 'registro', 'registros')}. ` : ''}Deixe o aplicativo aberto até terminar.`];
    return ['', I.sino, 'Conferindo o backup.', ultimo];
  }
  const cartao = () => bilhete(...estado());

  /** Na tela Backup e ajuda. */
  const faixa = () => {
    if (!C.copia()) return h`<h2>Backup online</h2><p>Guarda tudo sozinho pela internet, sem você precisar lembrar.</p><button type="button" class="bt cheio depois" data-ir="copia">Ligar o backup online</button>`;
    const [cls, icone, forte] = estado();
    return h`<h2>Backup online</h2><button type="button" class="bilhete ${cls}" data-ir="copia">${icone}<span><b>${forte}</b></span>${I.seta}</button>`;
  };
  /** A faixa amarela de Vender e de Avisos, ou null. serio: em Vender nao pode ficar escondida. */
  function lembrete() {
    const b = C.copia(), idade = (d) => {
      const n = d ? Math.floor((Date.now() - new Date(d)) / 864e5) : NaN;
      return n >= -1 ? Math.max(0, n) : null; // data estragada ou de relogio adiantado: como se nunca tivesse feito
    };
    if (b) {
      const n = idade(b.conferido || b.desde), arquivo = idade(dados.config.ultimoBackup);
      // arquivo recente tambem e backup: o online atrasado nao passa na frente
      return b.parado ? { ir: 'copia', texto: 'O backup online parou', serio: true }
        : n >= 7 ? { ir: 'copia', texto: `Backup online sem enviar há ${n} dias`, serio: n >= 14 && !(arquivo != null && arquivo < 14) } : null;
    }
    const n = idade(dados.config.ultimoBackup);
    return dados.produtos.size && (n == null || n >= 7) ? { ir: 'mais', texto: n == null ? 'Faça o primeiro backup' : `Faça backup: já são ${n} dias`, serio: n == null || n >= 14 } : null;
  }

  // ---------- a tela ----------
  const pedirCodigo = () => h`<form id="fc" autocomplete="off" novalidate><div class="campo-f"><label>Código do backup<textarea class="caixa obs" name="codigo" rows="4" maxlength="400" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea></label><small>Copie o código de quem montou o seu backup e cole aqui. Ele começa com https.</small></div></form>`;
  const diaInteiro = (d) => new Date(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (l) => l.toUpperCase());
  const listaDias = (s) => h`<div class="pilha">${s.pontos.map((p) => h`<button type="button" class="bt" data-a="recuperarDia" data-seq="${p.seq}">${diaNome(p.quando) === 'Hoje' ? 'Hoje' : diaNome(p.quando) === 'Ontem' ? 'Ontem' : diaInteiro(p.quando)}, ${hora(p.quando)}</button>`)}</div>`;
  const outroCelular = (s) => (s.aparelhoNome && s.aparelhoNome !== 'Celular' ? `o celular ${s.aparelhoNome}` : 'o outro celular');

  function escolha() {
    const { s, caso, meu } = visto, tem = s.pontos.length > 0;
    if (caso === 'esperar') {
      return h`${bilhete('amarelo', I.sino, 'O backup ainda não está completo.', 'Abra o aplicativo no outro celular, com internet, e espere aparecer “Tudo guardado”. Depois tente aqui de novo.')}
        <div class="pilha"><button type="button" class="bt pri" data-a="olharDeNovo">Tentar de novo</button>${s.parcial ? h`<button type="button" class="bt" data-a="recuperarDia">O outro celular não funciona mais</button>` : ''}<button type="button" class="bt txt" data-a="largarEscolha">Agora não</button></div>`;
    }
    if (dias) return h`<h2>Voltar a qual dia?</h2><p>Vem tudo como estava naquele horário.</p>${listaDias(s)}<div class="pilha"><button type="button" class="bt txt" data-a="fecharDias">Fechar a lista</button></div>`;
    return h`${tem ? h`<h2>Achei um backup</h2><p>O último envio completo foi ${quando(s.pontos[0].quando)}.</p>` : h`<h2>Há um backup pela metade</h2><p>Outro celular começou a enviar e não terminou.</p>`}
      ${!meu && s.aparelho ? bilhete('amarelo', I.alerta, 'O outro celular ainda funciona?', `Abra o aplicativo nele, com internet, antes de continuar. O que ele não enviou não vem para cá. Depois disso, ${outroCelular(s)} para de enviar.`) : ''}
      <div class="pilha">${tem ? h`<button type="button" class="bt pri" data-a="recuperarDia">Trazer o backup para este celular</button><button type="button" class="bt" data-a="verDias">Escolher outro dia</button>` : s.parcial ? h`<button type="button" class="bt" data-a="recuperarDia">Trazer o que chegou para este celular</button>` : ''}
      ${caso === 'recuperar' ? '' : h`<button type="button" class="bt" data-a="guardarEste">Ficar com o que está neste celular</button>`}
      <button type="button" class="bt txt" data-a="largarEscolha">Agora não</button></div>`;
  }
  T.copia = () => {
    const b = C.copia();
    if (visto) return h`<div class="pg">${topo('Backup online')}${escolha()}</div>`;
    if (!b || codigo) {
      return h`<div class="pg">${topo('Backup online')}<p>${b ? 'Cole o código novo. O que está neste celular continua aqui.' : 'Tudo o que você cadastra e vende fica guardado também na internet. O aplicativo continua funcionando sem ela e envia depois.'}</p>${pedirCodigo()}</div>`;
    }
    const decidir = b.parado === 'aparelho' || b.parado === 'antigo' || b.parado === 'apagar';
    return h`<div class="pg">${topo('Backup online')}
      <div id="situacaoCopia" role="status">${cartao()}</div>
      <div class="pilha">
      ${b.parado === 'chave' ? h`<button type="button" class="bt pri" data-a="outroCodigo">Colar o código novo</button>`
    : b.parado === 'apagar' ? h`<button type="button" class="bt pri" data-a="enviarAssim">Enviar como está neste celular</button><button type="button" class="bt" data-a="verDias">Trazer o backup para este celular</button>`
      : decidir ? h`<button type="button" class="bt pri" data-a="olharDeNovo">Escolher o que vale</button>`
        : h`<button type="button" class="bt" data-a="enviarJa">Enviar agora</button>`}</div>
      ${b.parado ? '' : h`<h2>Voltar a outro dia</h2><p>O backup guarda um retrato por dia, dos últimos 30 dias.</p><div class="pilha"><button type="button" class="bt" data-a="verDias">Ver os dias guardados</button></div>`}
      <button type="button" class="bt txt cheio desligar" data-a="desligarCopia">Desligar o backup deste celular</button></div>`;
  };
  T.copia.base = () => (!visto && (!C.copia() || codigo) ? h`<button type="submit" form="fc" class="bt pri cheio">Ligar</button>` : '');
  T.copia.sair = () => { visto = null; dias = false; codigo = false; };
  T.copia.depois = () => {
    const f = $('#fc');
    if (!f) return;
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = f.codigo.value.trim();
      if (!v) return apontar('[name=codigo]', 'Cole o código do backup.');
      comRede('Procurando o backup', () => olhar(v), (x) => (aqui() ? apontar('[name=codigo]', x.message) : avisar(x.message)));
    };
  };

  // ---------- espera: cobre a tela, para nada mudar aqui enquanto os dados sao trocados ----------
  let espera = null;
  function cobrir(texto, desistir) {
    const e = document.createElement('div');
    e.id = 'espera'; e.tabIndex = -1;
    e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-labelledby', 'esperaTexto');
    e.innerHTML = h`<div><i class="gira" aria-hidden="true"></i><p id="esperaTexto" role="status">${texto}</p>${desistir ? h`<button type="button" class="bt">Desistir</button>` : ''}</div>`;
    const irmaos = [...document.body.children].filter((x) => !x.inert && x.id !== 'aviso');
    irmaos.forEach((x) => { x.inert = true; });
    document.body.append(e);
    e.focus();
    const bt = e.querySelector('button');
    if (bt) bt.onclick = desistir;
    return {
      dizer(t, semVolta) { e.querySelector('p').textContent = t; if (semVolta) bt?.remove(); },
      fim() { e.remove(); irmaos.forEach((x) => { x.inert = false; }); },
    };
  }
  // voltar enquanto baixa e desistir
  addEventListener('hashchange', () => { if (espera && !aqui()) espera.desistir?.(); });
  async function comRede(texto, f, errou = (x) => avisar(x.message), desistir) {
    if (espera) return;
    espera = { ...cobrir(texto, desistir), desistir };
    let erro = null;
    try { await f(espera); } catch (x) { console.warn('backup:', x.message); erro = x; }
    espera.fim(); espera = null;
    if (erro) errou(erro); else if (aqui()) desenhar();
  }

  // ---------- ligar, escolher, recuperar ----------
  async function olhar(v) {
    const r = await C.olhar(v);
    codigo = false; dias = false;
    if (r.caso === 'comecar' || r.caso === 'continuar') {
      visto = null;
      await C.usarEste(r);
      avisar('Backup online ligado.');
    } else visto = r;
  }
  const codigoDe = ({ url, slug, chave }) => `${url}/#${slug}.${chave}`;
  // algo mudou no servidor enquanto ela escolhia: mostra como esta agora, para ela escolher de novo
  async function refazer(v, erro) {
    try { const r = await C.olhar(codigoDe(v.ligacao)); if (aqui()) { visto = v.soDias ? { ...r, soDias: true } : r; dias = dias && r.s.pontos.length > 0; } } catch { /* sem rede: fica como estava */ }
    throw erro;
  }
  const mostrar = (x) => { if (aqui()) desenhar(); avisar(x.message); };
  const semRespostas = () => { visto = null; dias = false; };
  Object.assign(A, {
    enviarJa: () => { C.enviarAgora(true); if (!navigator.onLine) avisar('Sem internet agora. O aplicativo envia quando ela voltar.'); },
    outroCodigo: () => { codigo = true; desenhar(); },
    largarEscolha: () => { semRespostas(); desenhar(); },
    fecharDias: () => { dias = false; if (visto?.soDias) visto = null; desenhar(); },
    olharDeNovo: () => comRede('Procurando o backup', async () => { const v = visto?.ligacao; await olhar(v ? codigoDe(v) : ''); }),
    verDias: () => {
      if (visto) { dias = true; return desenhar(); }
      return comRede('Procurando os dias guardados', async () => {
        const r = await C.olhar('');
        if (!r.s.pontos.length) throw new Error('Ainda não há nenhum dia guardado.');
        visto = { ...r, soDias: true }; dias = true;
      });
    },
    async guardarEste() {
      let n = null;
      const v = visto;
      await comRede('Comparando com o backup', async () => { n = await C.quantosSomem(v); });
      if (n == null || visto !== v) return;
      const texto = n ? `${plural(n, 'registro que só existe', 'registros que só existem')} no backup ${n === 1 ? 'deixa' : 'deixam'} de valer.${v.s.pontos.length ? ' Se mudar de ideia, dá para voltar ao que era por 30 dias.' : ' Não dá para trazer de volta depois.'}` : 'O backup passa a guardar o que está neste celular.';
      if (!(await perguntar('Ficar com o que está neste celular?', texto, 'Ficar com este', 'Voltar', n > C.MUITOS ? 'perigo' : ''))) return;
      comRede('Ligando o backup', async () => { try { await C.usarEste(v, true); } catch (x) { await refazer(v, x); } semRespostas(); avisar('Backup online ligado.'); }, mostrar);
    },
    async enviarAssim() {
      const n = C.copia().apagar;
      if (!(await perguntar('Enviar como está neste celular?', `${plural(n, 'registro deixa', 'registros deixam')} de valer no backup. Se mudar de ideia, dá para voltar a um dia anterior por 30 dias.`, 'Enviar', 'Voltar', 'perigo'))) return;
      comRede('Enviando', () => C.enviarAssimMesmo());
    },
    async recuperarDia(d) {
      const v = visto, seq = d.seq ? Number(d.seq) : null, p = d.seq ? v.s.pontos.find((x) => x.seq === seq) : v.s.pontos[0];
      if (!p && !(await perguntar('Trazer o que chegou?', 'O outro celular não terminou de enviar. Podem faltar vendas, produtos ou clientes. Só faça isto se ele não funciona mais.', 'Trazer o que chegou', 'Voltar', 'perigo'))) return;
      if (v.aqui && !(await perguntar('Trazer o backup para este celular?', `${p ? `Vem tudo como estava ${quando(p.quando)}. ` : ''}O que está neste celular agora será trocado. Dá para desfazer em Backup e ajuda.`, 'Trazer o backup', 'Voltar', 'perigo'))) return;
      const parar = new AbortController();
      let veio = null;
      await comRede('Baixando os dados', async (e) => {
        try { veio = await C.recuperar(v, seq, { andou: e.dizer, sinal: parar.signal }); } catch (x) { await refazer(v, x); }
        if (veio) { semRespostas(); await c.trocouTudo(); }
      }, mostrar, () => parar.abort());
      if (!veio) return;
      // a tela de tras ainda mostra os dados de antes
      if (aqui()) desenhar(); else vai('copia');
      avisar(veio.semFoto ? `Backup recuperado. ${plural(veio.semFoto, 'foto não tinha sido enviada', 'fotos não tinham sido enviadas')}.` : 'Backup recuperado.');
    },
    async desligarCopia() {
      if (!(await perguntar('Desligar o backup online?', 'Este celular para de enviar. O que já foi guardado continua lá, e tudo continua neste celular.', 'Desligar', 'Voltar', 'perigo'))) return;
      comRede('Desligando', async () => { await C.desligar(); semRespostas(); avisar('Backup online desligado.'); });
    },
  });

  // o ciclo avisa a cada passo: so o cartao muda; a tela inteira, so quando os botoes tambem mudam
  let eraParado = null;
  function mudou() {
    const p = C.copia()?.parado ?? null, virou = p !== eraParado;
    eraParado = p;
    if (espera) return;
    if (virou) return c.atualizar(['copia', 'mais', 'inicio', 'avisos']);
    const e = $('#situacaoCopia');
    if (e && C.copia()) { const novo = String(cartao()); if (e.dataset.era !== novo) { e.innerHTML = novo; e.dataset.era = novo; } }
  }
  return { faixa, lembrete, mudou, ligado: () => !!C.copia() && !C.copia().parado };
}
