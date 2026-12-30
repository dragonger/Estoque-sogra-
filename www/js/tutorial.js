// Tutorial: na primeira vez em cada tela, escurece o resto e explica um botao por vez. Textos em roteiro.js.
// So mostra: nao aciona o botao destacado nem grava nada do estoque. O que ela ja viu fica no localStorage.
import { MAXIMO, ROTEIRO } from './roteiro.js';

const CHAVE = 'tutorial', FOLGA = 12, BORDA = 6;
// auto: true = explica sozinho, false = so pelo botao ?, null = ainda nao perguntou
export function lerEstado(texto) {
  let e = null;
  try { e = JSON.parse(texto); } catch { /* estragado: comeca de novo */ }
  return { auto: typeof e?.auto === 'boolean' ? e.auto : null, vistos: Array.isArray(e?.vistos) ? e.vistos.filter((x) => typeof x === 'string') : [] };
}
/** Os passos da tela que cabem agora. ve(seletor): o alvo esta na tela? */
export function passosDe(nome, vistos, ve) {
  return (Object.hasOwn(ROTEIRO, nome) ? ROTEIRO[nome] : [])
    .map(([id, alvo, titulo, texto, extra = {}]) => ({ id: `${nome}.${id}`, alvo: [alvo].flat(), titulo, texto, ...extra }))
    .filter((p) => !vistos.includes(p.id) && p.alvo.some(ve) && !(p.fora && ve(p.fora)))
    .slice(0, MAXIMO);
}

/** d: apoio de tela que vem de app.js. */
export function ligarTutorial(d) {
  const { $, tela, barra, avisoEl, h, folha, temFolha, focar, marcaDoFoco, nomeTela, vai, troca, semAnimar } = d;
  const caixa = $('#tutorial');
  let estado = lerEstado(localStorage.getItem(CHAVE));
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaco: vale ate fechar */ } };
  const marcar = (ids) => { const novos = ids.filter((i) => !estado.vistos.includes(i)); if (novos.length) { estado.vistos.push(...novos); guardar(); } };

  // seletor que a WebView antiga nao entende conta como ausente
  function achar(s) {
    try { // o que esta dentro de um details fechado tem altura, mas ela nao ve
      return [...document.querySelectorAll(s)].find((e) => (tela.contains(e) || barra.contains(e)) && e.offsetHeight > 0 && !e.closest('details:not([open]) > :not(summary)')) || null; } catch { return null; }
  }
  const elementos = (p) => p.alvo.map(achar).filter(Boolean);
  const passos = (vistos) => passosDe(nomeTela(), vistos, achar);

  let agora = null; // { nome, lista, k, foco }
  let espera = 0;

  function lugarDoAlvo(p) {
    const r = elementos(p).map((e) => (e.closest('.campo-f') || e).getBoundingClientRect());
    if (!r.length) return null;
    const lado = (k, f) => f(...r.map((x) => x[k]));
    return {
      top: lado('top', Math.min) - BORDA, bottom: lado('bottom', Math.max) + BORDA,
      left: Math.max(4, lado('left', Math.min) - BORDA), right: Math.min(innerWidth - 4, lado('right', Math.max) + BORDA),
    };
  }

  // Poe o alvo a vista e o balao embaixo ou em cima dele, sem cobrir. rolar: false quando so mudou o tamanho da tela.
  function posicionar(rolar) {
    const p = agora?.lista[agora.k];
    if (!p) return;
    const luz = $('.tut-luz', caixa), balao = $('.tut-balao', caixa);
    balao.style.maxHeight = '';
    if (rolar) tela.style.paddingBottom = '';
    let r = lugarDoAlvo(p);
    if (!r) return andar(1);
    const naBarra = barra.contains(elementos(p)[0]);
    let altura = Math.min(balao.offsetHeight, innerHeight - 72 - FOLGA * 3);
    const fundo = () => innerHeight - (naBarra || barra.hidden ? 0 : barra.offsetHeight);
    const embaixo = () => innerHeight - r.bottom >= altura + FOLGA * 2, emcima = () => r.top >= altura + FOLGA * 2;
    const cabe = () => r.top >= FOLGA && r.bottom <= fundo() && (embaixo() || emcima());
    if (rolar && !naBarra && !cabe()) {
      scrollBy(0, r.top - FOLGA * 2);
      r = lugarDoAlvo(p);
      if (!cabe()) { // fim da pagina: tenta o alvo rente ao rodape, com o balao em cima
        const antes = scrollY;
        scrollBy(0, r.bottom - fundo() + FOLGA);
        r = lugarDoAlvo(p);
        if (!cabe()) { // alvo grande ou balao alto: sobra espaco no fim, so enquanto explica, para o alvo subir
          tela.style.paddingBottom = '100vh';
          scrollTo(0, antes);
          scrollBy(0, lugarDoAlvo(p).top - FOLGA * 2);
          r = lugarDoAlvo(p);
        }
      }
    }
    // alvo maior que o espaco: mostra a parte que cabe
    let topo = Math.max(4, r.top), fim = Math.min(innerHeight - 4, r.bottom), acima = false;
    if (innerHeight - fim < altura + FOLGA * 2) {
      if (topo >= altura + FOLGA * 2) acima = true;
      else if (naBarra) { acima = true; altura = Math.max(200, topo - FOLGA * 2); /* o texto rola */ } else fim = Math.max(topo + 48, innerHeight - altura - FOLGA * 2);
    }
    Object.assign(luz.style, { left: r.left + 'px', top: topo + 'px', width: r.right - r.left + 'px', height: Math.max(48, fim - topo) + 'px' });
    balao.style.maxHeight = altura + 'px';
    balao.style.top = (acima ? topo - FOLGA - altura : Math.min(fim + FOLGA, innerHeight - altura - FOLGA)) + 'px';
  }

  function mostrar() {
    const { lista, k } = agora, p = lista[k], ultimo = k === lista.length - 1;
    marcar([p.id]);
    $('.tut-balao', caixa)?.remove();
    // balao novo a cada passo: o TalkBack le tudo quando ele recebe o foco
    caixa.insertAdjacentHTML('beforeend', String(h`<div class="tut-balao" role="dialog" aria-modal="true" aria-labelledby="tutTitulo" aria-describedby="tutTexto" tabindex="-1">
      <div class="tut-texto"><h2 id="tutTitulo">${p.titulo}</h2><p id="tutTexto">${p.texto}</p></div>
      <div class="tut-pe">${lista.length > 1 ? h`<span class="tut-conta">${k + 1} de ${lista.length}</span>` : ''}${ultimo && !p.ir ? '' : h`<button type="button" class="bt txt" data-t="pular">${ultimo ? 'Agora não' : 'Pular'}</button>`}
        <div class="tut-anda">${k ? h`<button type="button" class="bt" data-t="volta">Voltar</button>` : ''}<button type="button" class="bt pri" data-t="${ultimo && p.ir ? 'ir' : 'segue'}">${ultimo ? p.botao || 'Entendi' : 'Próximo'}</button></div></div></div>`));
    const balao = $('.tut-balao', caixa);
    posicionar(true);
    if (!semAnimar.matches) balao.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.16,1,.3,1)' });
    balao.focus({ preventScroll: true });
  }
  function andar(n) {
    if (!agora) return;
    agora.k += n;
    if (agora.k < 0 || agora.k >= agora.lista.length) return fechar();
    mostrar();
  }
  function abrir(lista) {
    clearTimeout(espera);
    if (!lista.length) return;
    agora = { lista, k: 0, foco: marcaDoFoco() };
    avisoEl.classList.remove('ve');
    caixa.innerHTML = '<div class="tut-luz"></div>';
    caixa.hidden = false;
    tela.inert = barra.inert = true;
    mostrar();
  }
  function fechar() {
    clearTimeout(espera);
    if (!agora) return;
    const { foco } = agora;
    agora = null;
    caixa.hidden = true;
    caixa.innerHTML = '';
    tela.style.paddingBottom = '';
    tela.inert = barra.inert = false;
    focar(foco);
  }
  // quem pula nao quer ver o resto desta tela
  function pular() {
    if (!agora) return;
    marcar(agora.lista.map((p) => p.id));
    fechar();
  }
  caixa.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t === 'pular') pular();
    else if (t === 'volta') andar(-1);
    else if (t === 'segue') andar(1);
    else if (t === 'ir') { const { ir } = agora.lista[agora.k]; fechar(); vai(ir); }
  });
  // tocar no escuro nao faz nada, nem tira o foco do balao
  caixa.addEventListener('mousedown', (e) => { if (!e.target.closest('.tut-balao')) e.preventDefault(); });
  caixa.addEventListener('wheel', (e) => { if (!e.target.closest('.tut-texto')) e.preventDefault(); }, { passive: false });
  const ajustar = () => { if (agora) posicionar(false); };
  addEventListener('resize', () => { if (agora) posicionar(true); });
  addEventListener('scroll', ajustar, { passive: true });

  const digitando = () => document.documentElement.classList.contains('teclado') || !!document.activeElement?.matches('input:not([type=checkbox],[type=radio],[type=file]),textarea,select');
  async function perguntar() {
    const v = await folha(h`<h2>Quer que eu mostre como funciona?</h2><p>Em cada tela que você abrir, o app explica os botões, um por vez. Dá para pular quando quiser.</p>
      <div class="pilha"><button class="bt pri" data-v="sim">Mostrar</button><button class="bt" data-v="">Agora não</button></div>`);
    estado.auto = v === 'sim';
    guardar();
    if (v) abrir(passos(estado.vistos));
    else d.avisar('Quando quiser, toque no ? de cada tela.');
  }
  // espera a tela parar, e nunca entra por cima de uma pergunta, do teclado ou de um aviso com botao
  function tentarAbrir(recado) {
    if (agora) return;
    if (digitando()) return; // comecou a preencher: fica para a proxima visita
    const aviso = avisoEl.classList.contains('ve');
    if (document.hidden || d.ocupado() || temFolha() || (aviso && (recado || $('button', avisoEl)))) { espera = setTimeout(tentarAbrir, 700, false); return; }
    if (estado.auto === null) { if (nomeTela() === 'inicio') perguntar(); return; }
    abrir(passos(estado.vistos));
  }

  return {
    aberto: () => !!agora,
    fechar, pular,
    ligado: () => estado.auto === true,
    /** Depois de cada desenho da tela: poe o botao ? e agenda a explicacao. */
    desenhou() {
      clearTimeout(espera);
      const nome = nomeTela();
      if (passosDe(nome, [], achar).length) {
        const b = h`<button type="button" class="ajuda" data-a="ajuda" aria-label="Como usar esta tela">?</button>`;
        const lugar = $('.pg>.topo', tela) || $('.ficha,.feito,.vf', tela);
        if (lugar) lugar.insertAdjacentHTML('beforeend', String(b));
        else { const t = $('.pg>h1', tela); if (t) { const l = document.createElement('div'); l.className = 'titulo'; t.replaceWith(l); l.append(t); l.insertAdjacentHTML('beforeend', String(b)); } }
      }
      if (estado.auto === false) return;
      if (estado.auto && !passos(estado.vistos).length) return;
      espera = setTimeout(tentarAbrir, nome === 'feito' ? 1100 : 500, true);
    },
    ajuda() { abrir(passos([])); },
    deNovo() { estado = { auto: true, vistos: [] }; guardar(); troca('inicio'); },
    parar() { estado.auto = false; guardar(); clearTimeout(espera); },
  };
}
