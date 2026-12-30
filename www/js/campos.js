// Campos que se arrumam enquanto ela digita (dinheiro 2590 vira 25,90, validade 0128 vira 01/28, telefone) e o recado
// embaixo do campo. As contas ficam em nucleo.js e pedidos.js; aqui so a ligacao com a tela, uma vez para o aplicativo todo.
import { digitarDinheiro, digitarValidade, dinheiroCampo, lerDinheiro } from './nucleo.js';
import { formatarDigitando, formatarTelefone } from './pedidos.js';

// ---- recado embaixo do campo: tipo 'erro' (impede salvar) ou 'dica' (so avisa). Nunca mexe no foco ----
let quantos = 0;
export function recado(campo, texto, tipo = 'erro') {
  const id = campo.dataset.recado, outros = (campo.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== id);
  let p = id ? document.getElementById(id) : null;
  if (!texto) {
    if (!id) return;
    p?.remove();
    delete campo.dataset.recado;
    campo.removeAttribute('aria-invalid');
    campo.classList.remove('errado');
    if (outros.length) campo.setAttribute('aria-describedby', outros.join(' '));
    else campo.removeAttribute('aria-describedby');
    return;
  }
  if (!p) {
    p = document.createElement('p');
    p.id = 'recado' + ++quantos;
    const coluna = campo.closest('.campo-f'), duas = coluna?.parentElement;
    // lado a lado, o recado ocupa a largura toda, embaixo dos dois: nao desalinha os campos
    const lado = duas?.matches('.duas') && new Set([...duas.querySelectorAll(':scope > .campo-f')].map((c) => c.offsetTop)).size === 1 && duas.children.length > 1;
    if (lado) duas.append(p); else if (coluna) coluna.append(p); else campo.after(p);
    campo.dataset.recado = p.id;
  }
  p.className = 'recado ' + tipo;
  p.setAttribute('role', tipo.startsWith('erro') ? 'alert' : 'status');
  if (p.textContent !== texto) p.textContent = texto;
  if (tipo.startsWith('erro')) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
  campo.setAttribute('aria-describedby', [...outros, p.id].join(' '));
}
/** Tira o que o salvar apontou. */
export function limparErrados(raiz) {
  for (const x of raiz.querySelectorAll('.errado')) x.classList.remove('errado');
  for (const x of raiz.querySelectorAll('[data-recado]')) if (document.getElementById(x.dataset.recado)?.classList.contains('salvar')) recado(x, '');
}

// recado que aparece com o dedo ainda no botao empurraria o botao e o toque se perderia: espera o toque acabar
let dedo = false;
export function depoisDoToque(f) {
  if (!dedo) return void setTimeout(f);
  const fim = () => { removeEventListener('pointerup', fim, true); removeEventListener('pointercancel', fim, true); setTimeout(f); };
  addEventListener('pointerup', fim, true);
  addEventListener('pointercancel', fim, true);
}

/**
 * Confere ao SAIR do campo (so se ha algo escrito) e, com o recado na tela, a cada letra, para sumir na hora.
 * regras: [seletor, (campo) => texto ou '', tipo, (campo) => onde o recado fica]
 */
export function vigiar(raiz, regras) {
  const conferir = (campo, [, regra, tipo, onde]) => recado(onde ? onde(campo) : campo, campo.value.trim() ? regra(campo) : '', tipo);
  raiz.addEventListener('focusout', (e) => {
    const c = e.target;
    for (const r of regras) if (c.matches(r[0])) depoisDoToque(() => {
      const alvo = r[3] ? r[3](c) : c; // o que o Salvar apontou fica
      if (c.isConnected && !document.getElementById(alvo.dataset.recado)?.classList.contains('salvar')) conferir(c, r);
    });
  });
  raiz.addEventListener('input', (e) => {
    const c = e.target;
    for (const r of regras) if (c.matches(r[0]) && (r[3] ? r[3](c) : c).dataset.recado) conferir(c, r);
  });
}

export function ligarCampos() {
  addEventListener('pointerdown', () => { dedo = true; }, true);
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { dedo = false; }, true);
  // telefone colado ou preenchido sozinho pode nao passar pela digitacao
  document.addEventListener('focusout', (e) => {
    const c = e.target;
    if (c.dataset?.campo === 'telefone' && formatarTelefone(c.value) !== c.value.trim()) c.value = formatarTelefone(c.value);
  });
  let recem = null; // campo de dinheiro que acabou de ser escolhido
  const antes = new WeakMap(); // o que havia no campo: ha teclado que nao avisa que esta apagando
  // antes do oninput de cada tela, que ja le o valor pronto
  document.addEventListener('input', (e) => {
    const c = e.target, tipo = c.dataset?.campo;
    c.classList?.remove('errado'); // ela esta corrigindo
    if (c.dataset?.recado && document.getElementById(c.dataset.recado)?.classList.contains('salvar')) recado(c, '');
    if (!tipo) return;
    recem = null;
    const era = antes.get(c) || '', apagando = !!e.inputType?.startsWith('delete') || (c.value.length < era.length && era.startsWith(c.value));
    if (tipo === 'telefone') { // so formata quem digita no fim; no meio ou apagando, o cursor fica onde esta
      // teclado do Android manda insertCompositionText com o pedaco todo: e digitacao
      const tipoEntrada = e.inputType || '', deUmaVez = !tipoEntrada || /^insert(From|ReplacementText)/.test(tipoEntrada) || (tipoEntrada === 'insertText' && e.data?.length > 1);
      if (!apagando && c.selectionStart === c.value.length) { const t = (deUmaVez ? formatarTelefone : formatarDigitando)(c.value); if (t !== c.value) { c.value = t; c.setSelectionRange(t.length, t.length); } }
      antes.set(c, c.value);
      return;
    }
    const novo = tipo === 'validade' ? digitarValidade(c.value, apagando)
      : e.inputType === 'insertFromPaste' ? dinheiroCampo(lerDinheiro(c.value)) : digitarDinheiro(c.value, apagando);
    if (novo !== c.value) c.value = novo;
    antes.set(c, c.value);
    c.setSelectionRange(c.value.length, c.value.length);
  }, true);
  // ao entrar no preco fica tudo marcado: o primeiro numero troca o valor inteiro
  document.addEventListener('focusin', (e) => {
    if (e.target.dataset?.campo) antes.set(e.target, e.target.value);
    recem = e.target.dataset?.campo === 'dinheiro' ? e.target : null;
    recem?.select();
  });
  document.addEventListener('click', (e) => {
    const c = e.target;
    if (c.dataset?.campo !== 'dinheiro') return;
    if (recem === c) c.select();
    else if (c.selectionStart === c.selectionEnd) c.setSelectionRange(c.value.length, c.value.length);
    recem = null;
  });
}
