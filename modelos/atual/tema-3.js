// Gema: miniaturas de papel recortado (preto, amarelo, rosa) e icones cheios.
// A classe t-nome diz ao CSS qual cor de fundo a miniatura usa.
{
  const K = '#141210', Y = '#ffc400', P = '#d6005a', W = '#fff';
  const papel = (nome, partes) => `<g class="t-${nome}" stroke="none">${partes}</g>`;
  const p = (cor, d) => `<path fill="${cor}" d="${d}"/>`;
  const aro = (cor, x, y, r, l) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${cor}" stroke-width="${l}"/>`;
  const cheio = (d) => `<path fill="currentColor" fill-rule="evenodd" stroke="none" d="${d}"/>`;
  window.TEMA_DESENHOS = {
    creme: papel('creme', p(K, 'M5.2 4.3 18.6 3.6 19 9.4 5 9.8Z') + p(W, 'M3 11 21 10.6 20.4 19Q20 21.6 17.4 21.6H6.8Q4 21.4 3.7 19Z') + p(P, 'M3.3 13.6 20.8 13 20.6 17.4 3.6 17.8Z') + `<circle cx="12" cy="15.4" r="1.5" fill="${W}"/>`),
    perfume: papel('perfume', p(Y, 'M8.4 1.8 15.8 2.4 15.3 7 8.8 6.6Z') + p(K, 'M10.2 6.4h3.6v3h-3.6z') + p(K, 'M4.6 9.2 19 8.8 19.8 22 4 21.6Z') + p(W, 'M8 12.6 15.8 12 16.2 18 8.3 18.4Z') + p(P, 'M12 13.3 14 15.2 12.1 17.2 10.1 15.3Z')),
    colar: papel('colar', `<path fill="none" stroke="${Y}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray=".1 3" d="M3.6 3C3.8 10 7.4 14 12 14S20.2 10 20.4 3"/>` + p(P, 'M12 22.5 7 17.4C5.4 15.6 6.4 12.8 9 12.8Q11 12.8 12 14.6Q13 12.8 15 12.8C17.6 12.8 18.6 15.6 17 17.4Z')),
    anel: papel('anel', aro(K, 12, 15.4, 6, 3.4) + p(P, 'M8.2 2h7.6L19 5.8 12 11.6 5 5.8Z') + p(W, 'M9.2 5.8h5.6L12 9.6Z')),
    brinco: papel('brinco', aro(Y, 7.4, 14.6, 4.8, 3) + aro(W, 16.8, 13.2, 4.2, 3) + p(K, 'M6.1 3.5h2.6v7.2H6.1z M15.5 2.6h2.6v7.2h-2.6z') + `<circle cx="7.4" cy="4" r="2.2" fill="${K}"/><circle cx="16.8" cy="3.4" r="2.2" fill="${K}"/>`),
    batom: papel('batom', p(P, 'M9.2 9.6V5.4L15 1.6V9.6Z') + p(W, 'M8.4 9.4h7.4v4H8.4z') + p(Y, 'M7 13.2 17.2 12.8 17.6 22.4 6.6 22.2Z') + p(K, 'M7 16h10.4v1.4H6.9z')),
    kit: papel('kit', p(K, 'M4 11.4 20 11 20.4 22 3.8 21.8Z') + p(K, 'M2.4 7.2 21.4 6.6 21.8 10.4 2.6 10.8Z') + p(P, 'M10.2 7h3.8l.2 15h-4z') + p(P, 'M12 7 5.6 5.4 6.8 1.4Z M12 7 18.6 5 16.8 1.2Z') + `<circle cx="12" cy="6.4" r="1.9" fill="${W}"/>`),
    caixa: `<g class="t-caixa">${cheio('M12 2 21.6 6.8 12 11.6 2.4 6.8Z M2.4 8.8 11 13.1V22L2.4 17.7Z M13 13.1 21.6 8.8V17.7L13 22Z')}</g>`,
    casa: cheio('M12 2 22.5 11.2H20V21.5H4V11.2H1.5Z M9.5 14h5v7.5h-5z'),
    barras: cheio('M3 11h4.6v8H3z M9.7 3h4.6v16H9.7z M16.4 8H21v11h-4.6z M2 20.4h20v2H2z'),
    gente: cheio('M12 2.2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z M3 22a9 8.6 0 0 1 18 0Z'),
    relogio: cheio('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Z M10.9 5.6v7l4.9 3 1.2-1.9-3.9-2.4V5.6Z'),
    alerta: cheio('M12 2.5 23 21.5H1Z M10.8 9.5h2.4v6h-2.4z M10.8 17h2.4v2.4h-2.4z'),
  };
}
