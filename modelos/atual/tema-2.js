/* Petroleo: desenhos cheios, em cores chapadas. A classe t-* diz ao CSS de que cor e o fundo da miniatura. */
{
  const P = '#0d4a57', C = '#ee5f4a', E = '#ff9f6e', W = '#fff', A = '#8fd3d6';
  const r = (x, y, w, h, rx, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="none"/>`;
  const o = (x, y, raio, f) => `<circle cx="${x}" cy="${y}" r="${raio}" fill="${f}" stroke="none"/>`;
  const f = (d, cor) => `<path d="${d}" fill="${cor}" stroke="none"/>`;
  const l = (d, cor, w) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}"/>`;
  const g = (tipo, ...partes) => `<g class="t-${tipo}">${partes.join('')}</g>`;
  const macio = 'fill="currentColor" fill-opacity=".2"';

  window.TEMA_DESENHOS = {
    perfume: g('perfume',
      r(8.2, 1.2, 7.6, 5.6, 1.8, E), r(10, 6.4, 4, 3.6, .4, P),
      f('M8.500 9.200h7c2.800.600 4 2.200 4 4.600v5.700a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-5.700c0-2.400 1.200-4 4-4.600z', P),
      r(8, 13.4, 8, 5.6, 1.6, W), o(12, 16.2, 1.5, C),
      l('M6.700 14.500v4', A, 1.2)),
    creme: g('creme',
      r(5, 3.5, 14, 6.5, 2.4, C), r(3, 9.5, 18, 12.5, 4.5, W),
      f('M3 13h18v5.500H3z', P), o(12, 15.750, 1.7, E),
      l('M7.500 5.800h5', W, 1.3)),
    colar: g('joia',
      l('M4.500 3c0 7.500 3.200 11.500 7.500 11.500s7.500-4 7.500-11.500', E, 1.5),
      o(5.2, 7.3, 1.2, W), o(18.8, 7.3, 1.2, W), o(7.6, 11.9, 1.2, W), o(16.4, 11.9, 1.2, W),
      f('M12 22.500c-3-2.200-4.600-3.900-4.600-5.800a2.400 2.400 0 0 1 4.600-1 2.400 2.400 0 0 1 4.600 1c0 1.900-1.600 3.600-4.600 5.800z', C),
      l('M9.400 16.900a1.200 1.200 0 0 1 1.100-1.100', W, 1)),
    anel: g('joia',
      `<circle cx="12" cy="15.300" r="6" fill="none" stroke="${E}" stroke-width="2.800"/>`,
      f('M8.700 2.500h6.600L18 6l-6 5.800L6 6z', W), f('M6 6h12l-6 5.800z', A), f('M9.800 6 12 2.500 14.200 6 12 11.800z', W)),
    brinco: g('joia',
      l('M7 3.6v2', W, 1.200), o(7, 3.6, 1.9, W),
      `<circle cx="7" cy="10.6" r="4.600" fill="none" stroke="${E}" stroke-width="2.500"/>`,
      o(7, 15.2, 1.9, C),
      l('M17 8.6v2', W, 1.200), o(17, 8.6, 1.9, W),
      `<circle cx="17" cy="15.6" r="4.600" fill="none" stroke="${E}" stroke-width="2.500"/>`,
      o(17, 20.2, 1.9, C)),
    batom: g('batom',
      f('M9 11V6.200c0-.6.300-1 .800-1.300l4-2.600c.500-.3 1.200 0 1.200.700v8z', C),
      r(8, 10, 8, 5, 1, E), r(6.8, 13.800, 10.400, 8.700, 2.4, P),
      l('M9.600 16.500v3', W, 1.3), l('M10.800 6.800v2', '#ffc3b8', 1.2)),
    kit: g('kit',
      r(4, 11, 16, 11, 2.6, W), r(2.800, 7.400, 18.400, 4.800, 1.8, W),
      f('M4 12.200h16v1.300H4z', '#ffd9cb'), f('M10.400 7.400h3.200V22h-3.200z', P),
      l('M12 7C9 7.500 6.800 6.400 7.200 4.400S10.800 2.800 12 7c1.200-4.200 4.400-4.600 4.800-2.600S15 7.500 12 7z', P, 1.700)),
    // caixa serve de aba na barra e de miniatura para o que nao tem tipo
    caixa: g('caixa',
      `<path d="M12 2.800 20.500 7v10L12 21.200 3.500 17V7z" ${macio} stroke="none"/>`,
      '<path d="M12 2.800 20.500 7v10L12 21.200 3.500 17V7zM3.500 7 12 11.200 20.500 7M12 11.200v10"/>'),
    casa: `<path d="M4.500 10.200 12 3.800l7.500 6.400V18a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z" ${macio}/><path d="M9.500 21v-4.500a2.500 2.500 0 0 1 5 0V21"/>`,
    barras: `<rect x="3" y="11" width="4.600" height="10" rx="2.300" ${macio}/><rect x="9.700" y="3" width="4.600" height="18" rx="2.300" ${macio}/><rect x="16.400" y="8" width="4.600" height="13" rx="2.300" ${macio}/>`,
    gente: `<circle cx="12" cy="7.800" r="4.600" ${macio}/><path d="M3.800 19.200c.800-3.600 4-5.400 8.200-5.400s7.400 1.800 8.200 5.400c.200 1-.500 1.800-1.500 1.800H5.300c-1 0-1.700-.8-1.500-1.800z" ${macio}/>`,
    relogio: `<circle cx="12" cy="12" r="9.200" ${macio}/><path d="M12 6.800V12l3.600 2.200"/>`,
    codigo: '<path class="canto" d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2"/><path class="traco" d="M7.500 8.500v7M11 8.500v7M13.500 8.500v7M16.500 8.500v7"/>',
    mic: `<rect x="8.500" y="2.500" width="7" height="12" rx="3.500" ${macio}/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500M8.500 21.500h7"/>`,
    lupa: `<circle cx="10.800" cy="10.800" r="6.800" ${macio}/><path d="m16 16 4.800 4.800"/>`,
  };
}
