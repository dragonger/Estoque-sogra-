// Campos que se arrumam enquanto ela digita: dinheiro como no banco (2590 vira 25,90) e validade mes/ano (0128 vira 01/28).
// As contas ficam em nucleo.js; aqui so a ligacao com a tela, uma vez para o aplicativo todo.
import { digitarDinheiro, digitarValidade, dinheiroCampo, lerDinheiro } from './nucleo.js';

export function ligarCampos() {
  let recem = null; // campo de dinheiro que acabou de ser escolhido
  const antes = new WeakMap(); // o que havia no campo: ha teclado que nao avisa que esta apagando
  // antes do oninput de cada tela, que ja le o valor pronto
  document.addEventListener('input', (e) => {
    const c = e.target, tipo = c.dataset?.campo;
    c.classList?.remove('errado'); // ela esta corrigindo
    if (!tipo) return;
    recem = null;
    const era = antes.get(c) || '', apagando = !!e.inputType?.startsWith('delete') || (c.value.length < era.length && era.startsWith(c.value));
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
